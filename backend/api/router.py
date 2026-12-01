"""
Capa de Red (API): Microservicio de Cálculo Biomecánico en FastAPI (Puerto 8001).
Expone únicamente los endpoints del motor biomecánico (WebSocket en tiempo real y control de sesión en RAM).
Toda la persistencia oficial, autenticación JWT, perfiles, rutinas y horarios residen en Django (Puerto 8000).
"""

import base64
import json
import logging
import time
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Header, WebSocket, WebSocketDisconnect

from backend.biomecanica.buffer_temporal import TemporalPoseBuffer
from backend.biomecanica.laboratorio_ablacion import LaboratorioAblacionCientifica
from backend.biomecanica.pipeline_principal import PipelineBiomecanicoPrincipal
from backend.biomecanica.reconstruccion_3d import (
    Reconstructor3DTemporal,
    calcular_angulos_flexion_frame,
)
from backend.core.config import BUFFER_MAXLEN, POST_FRAMES, PRE_FRAMES, SERVER_PORT
from backend.schemas.modelos_sesion import IniciarEntrenamientoInput

logger = logging.getLogger(__name__)
router = APIRouter()

CALIBRATION_REQUIRED_FRAMES: int = 45
# Almacén en memoria RAM de búferes temporales por sesión
SESIONES_BUFFER: Dict[str, TemporalPoseBuffer] = {}

# Motor de reconstrucción cinemática 3D temporal
RECONSTRUCTOR_3D = Reconstructor3DTemporal(tamano_ventana_gauss=5, sigma=1.0)


def extraer_usuario_jwt(
    authorization: Optional[str] = None,
    x_user_id: Optional[str] = None,
) -> Dict[str, Optional[str]]:
    """
    Extrae el identificador del usuario (`sub`) desde el token JWT emitido por Django
    en la cabecera `Authorization: Bearer <token>`, sin conectarse a Supabase.
    """
    uid = x_user_id.strip() if x_user_id and x_user_id.strip() else None
    email = None
    token_raw: Optional[str] = None

    if authorization and authorization.lower().startswith("bearer "):
        token = authorization[7:].strip()
        if token:
            token_raw = token
            partes = token.split(".")
            if len(partes) >= 2:
                try:
                    b64 = partes[1]
                    padding = "=" * (-len(b64) % 4)
                    payload_bytes = base64.urlsafe_b64decode(b64 + padding)
                    claims = json.loads(payload_bytes.decode("utf-8"))
                    if isinstance(claims, dict):
                        uid = str(claims.get("sub") or claims.get("user_id") or uid or "") or None
                        email = claims.get("email")
                except Exception:
                    pass

    return {"usuario_id": uid, "email": email, "token": token_raw}


# ============================================================================
# ENDPOINTS REST: CONTROL EN RAM DEL MOTOR BIOMECÁNICO (PUERTO 8001)
# ============================================================================

@router.get("/health")
@router.get("/api/health")
async def health_check() -> Dict[str, Any]:
    """Endpoint de verificación de salud para el puente Next.js (:3000) <-> FastAPI (:8001)."""
    return {
        "status": "ok",
        "motor": "VolleyScan AI — MediaPipe Strict 8-Angles & 4-Phases Engine",
        "puerto": SERVER_PORT,
    }


@router.post("/api/entrenamiento/iniciar")
async def iniciar_entrenamiento(
    datos: Optional[IniciarEntrenamientoInput] = None,
    authorization: Optional[str] = Header(default=None),
) -> Dict[str, Any]:
    """
    Inicializa en memoria RAM el búfer circular temporal de 60 fotogramas para la sesión de cámara.
    """
    jwt_info = extraer_usuario_jwt(authorization)
    u_id = (
        jwt_info["usuario_id"]
        or (datos.usuario_id if datos and datos.usuario_id else None)
        or "atleta"
    )
    disp = datos.dispositivo if datos and datos.dispositivo else "VolleyScan Next.js Analisis IA 3D"
    s_id = f"trn_{int(time.time() * 1000)}"
    SESIONES_BUFFER[s_id] = TemporalPoseBuffer(
        maxlen=BUFFER_MAXLEN,
        pre_frames=PRE_FRAMES,
        post_frames=POST_FRAMES,
    )
    return {
        "sesion_id": s_id,
        "usuario_id": str(u_id),
        "dispositivo": disp,
        "fecha_inicio": datetime.now(timezone.utc).isoformat(),
        "total_gestos": 0,
    }


@router.post("/api/entrenamiento/{sesion_id}/salto")
async def registrar_salto_endpoint(
    sesion_id: str = "activa",
    payload: Optional[Dict[str, Any]] = None,
    authorization: Optional[str] = Header(default=None),
) -> Dict[str, Any]:
    """
    Acuse de recibo en tiempo real de un salto/gesto evaluado por el motor biomecánico.
    La persistencia oficial en MySQL la realiza Django en `POST /api/ia/analisis/sesiones`.
    """
    jwt_info = extraer_usuario_jwt(authorization)
    datos = dict(payload or {})
    uid = str(jwt_info["usuario_id"] or datos.get("usuario_id") or "atleta")
    return {
        "status": "ok",
        "codigo": 200,
        "sesion_id": sesion_id,
        "usuario_id": uid,
        "modo": "biomecanica_ram_8001",
    }


@router.post("/api/sesiones/finalizar")
async def finalizar_sesion_endpoint(
    datos_sesion: Dict[str, Any],
    authorization: Optional[str] = Header(default=None),
) -> Dict[str, Any]:
    """
    Limpia el búfer temporal en RAM al finalizar la sesión de cámara.
    La sesión completa se guarda oficialmente en Django (`POST /api/ia/analisis/sesiones`).
    """
    jwt_info = extraer_usuario_jwt(authorization)
    datos = dict(datos_sesion or {})
    sid = str(datos.get("sesion_id") or datos.get("id") or "")
    if sid and sid in SESIONES_BUFFER:
        SESIONES_BUFFER.pop(sid, None)
    return {
        "status": "ok",
        "mensaje": "Búfer biomecánico finalizado en FastAPI (:8001)",
        "usuario_id": str(jwt_info["usuario_id"] or datos.get("usuario_id") or "atleta"),
    }


# ============================================================================
# UTILIDADES INTERNAS DE TELEMETRÍA 3D Y 4 FASES
# ============================================================================

def _mapear_8_angulos_a_dict(angulos_8: List[float]) -> Dict[str, Optional[float]]:
    """Convierte el vector de 8 ángulos [codo_izq, codo_der, hombro_izq, hombro_der, rodilla_izq, rodilla_der, cadera_izq, cadera_der] al diccionario canónico del frontend Next.js."""
    if not isinstance(angulos_8, (list, tuple)) or len(angulos_8) < 8:
        return {}
    return {
        "codoI": round(float(angulos_8[0]), 1),
        "codoD": round(float(angulos_8[1]), 1),
        "hombroI": round(float(angulos_8[2]), 1),
        "hombroD": round(float(angulos_8[3]), 1),
        "rodillaI": round(float(angulos_8[4]), 1),
        "rodillaD": round(float(angulos_8[5]), 1),
        "caderaI": round(float(angulos_8[6]), 1),
        "caderaD": round(float(angulos_8[7]), 1),
    }


def _inferir_fase_en_vivo(telemetria: Dict[str, Any], angulos_8: List[float]) -> str:
    """Determina la fase biomecánica instantánea para el HUD del frontend Next.js."""
    estado_buf = str(telemetria.get("estado_buffer") or "ESCUCHANDO")
    if estado_buf == "ENCUADRE_INCOMPLETO":
        return "sin_cuerpo"
    if estado_buf == "ESPERANDO_POST":
        return "golpeo"
    if estado_buf == "COOLDOWN":
        return "caida"
    metricas_f = telemetria.get("metricas_frame") or {}
    if float(metricas_f.get("salto_vertical_cm") or 0.0) > 2.0:
        return "vuelo"
    if len(angulos_8) >= 6 and min(float(angulos_8[4]), float(angulos_8[5])) < 135.0:
        return "carga"
    return "preparacion"


def _extraer_esqueleto_3d_vivo(
    puntos_3d: Dict[str, Any],
    puntos_2d: Dict[str, Any],
) -> Dict[str, List[float]]:
    """Prepara las articulaciones 3D esenciales del último frame en el búfer temporal para el Visor 3D."""
    claves = (
        "nariz",
        "hombro_izq",
        "hombro_der",
        "codo_izq",
        "codo_der",
        "muneca_izq",
        "muneca_der",
        "cadera_izq",
        "cadera_der",
        "rodilla_izq",
        "rodilla_der",
        "tobillo_izq",
        "tobillo_der",
    )
    esqueleto: Dict[str, List[float]] = {}
    fuente = puntos_3d if isinstance(puntos_3d, dict) and puntos_3d else puntos_2d
    if not isinstance(fuente, dict):
        return esqueleto

    for k in claves:
        pt = fuente.get(k) or puntos_2d.get(k)
        if isinstance(pt, (list, tuple)) and len(pt) >= 3:
            vis = float(pt[3]) if len(pt) > 3 else 0.95
            esqueleto[k] = [round(float(pt[0]), 4), round(float(pt[1]), 4), round(float(pt[2]), 4), round(vis, 3)]

    if "nariz" not in esqueleto and "hombro_izq" in esqueleto and "hombro_der" in esqueleto:
        hi = esqueleto["hombro_izq"]
        hd = esqueleto["hombro_der"]
        esqueleto["nariz"] = [
            round((hi[0] + hd[0]) / 2.0, 4),
            round((hi[1] + hd[1]) / 2.0 - 0.16, 4),
            round((hi[2] + hd[2]) / 2.0, 4),
            0.95,
        ]
    return esqueleto


def _construir_fases_en_vivo(
    telemetria: Dict[str, Any],
    fase_live: str,
    ang_dict: Dict[str, Optional[float]],
    gesto_solicitado: str,
) -> Dict[str, Any]:
    """Construye la telemetría reactiva de las 4 Fases Biomecánicas para el panel en tiempo real."""
    estado_buf = str(telemetria.get("estado_buffer") or "ESCUCHANDO")
    motivo_bloqueo = telemetria.get("motivo_bloqueo")
    metricas_f = telemetria.get("metricas_frame") or {}
    salto_cm = round(float(metricas_f.get("salto_vertical_cm") or 0.0), 1)
    vel_pico = round(float(metricas_f.get("velocidad_pico") or metricas_f.get("velocidad_muneca_ms") or 0.0), 2)

    rod_d = ang_dict.get("rodillaD")
    rod_i = ang_dict.get("rodillaI")
    rod_vals = [v for v in (rod_d, rod_i) if v is not None]
    rod_min = min(rod_vals) if rod_vals else None
    codo_vals = [v for v in (ang_dict.get("codoD"), ang_dict.get("codoI")) if v is not None]
    codo_max = max(codo_vals) if codo_vals else None
    hombro_vals = [v for v in (ang_dict.get("hombroD"), ang_dict.get("hombroI")) if v is not None]
    hombro_max = max(hombro_vals) if hombro_vals else None
    asimetria = abs(rod_d - rod_i) if (rod_d is not None and rod_i is not None) else None

    fase_map = {
        "sin_cuerpo": "fase_1",
        "preparacion": "fase_1",
        "carga": "fase_1",
        "vuelo": "fase_2",
        "armado": "fase_2",
        "golpeo": "fase_3",
        "contacto": "fase_3",
        "caida": "fase_4",
    }
    fase_activa = fase_map.get(fase_live, "fase_1")

    if motivo_bloqueo:
        diag_vivo = str(motivo_bloqueo)
    elif estado_buf == "ESPERANDO_POST":
        diag_vivo = "Instante crítico (t0) detectado: capturando fase de aterrizaje y estabilización."
    elif estado_buf == "COOLDOWN":
        diag_vivo = "Evaluando amortiguación bilateral de aterrizaje antes de cerrar el ciclo."
    elif fase_live == "carga":
        diag_vivo = f"Fase de carga detectada: flexión de rodilla en {round(rod_min, 1) if rod_min is not None else '—'}°."
    elif fase_live == "vuelo":
        diag_vivo = f"Despegue activo ({salto_cm} cm): manteniendo brazo armado hacia el impacto."
    else:
        diag_vivo = "Monitoreo 3D activo en puerto :8001 (esperando secuencia técnica completa)."

    f1_ok = rod_min is not None and 90.0 <= rod_min <= 130.0
    f2_ok = hombro_max is not None and hombro_max >= 105.0
    f3_ok = codo_max is not None and codo_max >= 155.0
    f4_ok = asimetria is not None and asimetria <= 15.0

    gesto_label = "Detección Automática (IA)" if gesto_solicitado == "auto" else gesto_solicitado.capitalize()

    return {
        "fase_activa": fase_activa,
        "gesto_en_vivo": gesto_label,
        "estado_buffer": estado_buf,
        "diagnostico_vivo": diag_vivo,
        "velocidad_pico_ms": vel_pico,
        "fases": {
            "fase_1": {
                "estado": "Óptimo" if f1_ok else ("En curso" if fase_activa == "fase_1" else "Monitoreando"),
                "activa": fase_activa == "fase_1",
                "diagnostico": (
                    f"Flexión de carga en rango ({round(rod_min)}°)"
                    if f1_ok
                    else (
                        f"Flexiona rodillas hacia 95°-120° (actual {round(rod_min)}°)"
                        if rod_min is not None
                        else "Esperando postura completa de carga."
                    )
                ),
            },
            "fase_2": {
                "estado": "Óptimo" if f2_ok else ("En curso" if fase_activa == "fase_2" else "Monitoreando"),
                "activa": fase_activa == "fase_2",
                "diagnostico": (
                    f"Elevación de hombro lista ({round(hombro_max)}°) · Salto {salto_cm} cm"
                    if f2_ok
                    else "Prepara elevación del codo armado (>110°) en el despegue."
                ),
            },
            "fase_3": {
                "estado": "Óptimo" if f3_ok else ("t0 Crítico" if fase_activa == "fase_3" else "Esperando t0"),
                "activa": fase_activa == "fase_3",
                "diagnostico": (
                    f"Extensión alta de impacto detectada ({round(codo_max)}°)"
                    if f3_ok
                    else "Extiende el codo sobre 165° al alcanzar el vértice t0."
                ),
            },
            "fase_4": {
                "estado": "Óptimo" if f4_ok else ("En curso" if fase_activa == "fase_4" else "Monitoreando"),
                "activa": fase_activa == "fase_4",
                "diagnostico": (
                    f"Simetría bilateral equilibrada (Δ {round(asimetria)}°)"
                    if f4_ok
                    else "Controla el descenso simétrico con ambas rodillas (<15° diferencia)."
                ),
            },
        },
    }


# ============================================================================
# WEBSOCKET: PROCESAMIENTO EN TIEMPO REAL CON BÚFER TEMPORAL Y 4 FASES
# ============================================================================

@router.websocket("/ws/analizar/{sesion_id}")
async def websocket_biomecanica(websocket: WebSocket, sesion_id: str) -> None:
    """
    Canal de streaming bidireccional en el puerto 8001. Recibe frames cinemáticos continuos a 30 FPS,
    monitorea el vértice de derivada cero (t0) con candados científicos y emite
    la evaluación completa en 4 fases junto al benchmark dinámico de ablación.
    """
    try:
        await websocket.accept()
    except Exception as exc:
        logger.warning("No se pudo aceptar la conexión WebSocket (%s): %s", sesion_id, exc)
        return

    qp = websocket.query_params
    token_qp = qp.get("token")
    uid_qp = qp.get("usuario_id")
    modo_qp = qp.get("modo", "")
    auth_header = websocket.headers.get("authorization") or (f"Bearer {token_qp}" if token_qp else None)
    jwt_ws = extraer_usuario_jwt(auth_header, uid_qp)
    usuario_id_ws = jwt_ws.get("usuario_id") or uid_qp or "atleta"

    if sesion_id not in SESIONES_BUFFER:
        SESIONES_BUFFER[sesion_id] = TemporalPoseBuffer(
            maxlen=BUFFER_MAXLEN,
            pre_frames=PRE_FRAMES,
            post_frames=POST_FRAMES,
        )

    buffer_temporal = SESIONES_BUFFER[sesion_id]
    buffer_temporal.iniciar_calibracion(frames_requeridos=CALIBRATION_REQUIRED_FRAMES)
    if modo_qp.lower() == "activo":
        buffer_temporal.estado_sesion = "ACTIVO"

    contador_saltos = 0

    try:
        while True:
            try:
                datos_raw = await websocket.receive_text()
            except WebSocketDisconnect:
                logger.info("WebSocket desconectado limpiamente para sesión: %s", sesion_id)
                break
            except RuntimeError:
                logger.info("Conexión WebSocket cerrada abruptamente por cliente: %s", sesion_id)
                break

            try:
                payload = json.loads(datos_raw)
                if not isinstance(payload, dict):
                    raise ValueError("El payload JSON recibido no es un objeto válido.")
            except (json.JSONDecodeError, ValueError, TypeError) as err_json:
                logger.warning("Frame corrupto ignorado en sesión %s: %s", sesion_id, err_json)
                try:
                    await websocket.send_json({
                        "tipo": "frame_corrupto",
                        "detalle": "Frame inválido o corrupto descartado sin interrumpir el motor.",
                    })
                except (WebSocketDisconnect, RuntimeError):
                    break
                continue

            try:
                if payload.get("usuario_id"):
                    usuario_id_ws = str(payload["usuario_id"])

                # Permitir saltar o desbloquear calibración manualmente desde Next.js
                if payload.get("saltar_calibracion") is True or payload.get("accion") == "saltar_calibracion":
                    buffer_temporal.calibrador.desbloquear_manual()
                    if payload.get("accion") == "saltar_calibracion":
                        await websocket.send_json({
                            "tipo": "calibracion_exitosa",
                            "estado_sesion": "ACTIVO",
                            "frames_calibrados": CALIBRATION_REQUIRED_FRAMES,
                            "frames_requeridos": CALIBRATION_REQUIRED_FRAMES,
                            "progreso_pct": 100.0,
                            "mensaje": "Calibrado / Listo — Sistema de captura activado.",
                        })
                        continue

                # Permitir reinicio explícito de calibración si el cliente lo solicita
                if payload.get("accion") == "reiniciar_calibracion":
                    buffer_temporal.iniciar_calibracion(frames_requeridos=CALIBRATION_REQUIRED_FRAMES)
                    await websocket.send_json({
                        "tipo": "estado_calibracion",
                        "estado_sesion": "CALIBRANDO",
                        "frames_calibrados": 0,
                        "frames_requeridos": CALIBRATION_REQUIRED_FRAMES,
                        "progreso_pct": 0.0,
                        "mensaje": "Ponte frente a la cámara en Posición de 'T' (brazos extendidos) durante 2 segundos para calibrar",
                    })
                    continue

                # 1. MÁQUINA DE ESTADOS DE SESIÓN: CALIBRANDO -> ACTIVO
                if buffer_temporal.estado_sesion == "CALIBRANDO":
                    evento_calibracion = buffer_temporal.procesar_calibracion(payload)
                    ang_cal = calcular_angulos_flexion_frame(payload)
                    evento_calibracion["angulos_cinematicos"] = ang_cal
                    evento_calibracion["angulos"] = _mapear_8_angulos_a_dict(ang_cal)
                    evento_calibracion["fase_detectada"] = "preparacion"
                    pts_cal_2d = payload.get("puntos") if isinstance(payload.get("puntos"), dict) else {}
                    pts_cal_3d = payload.get("puntos_mundo") if isinstance(payload.get("puntos_mundo"), dict) else pts_cal_2d
                    evento_calibracion["skeleton_3d"] = _extraer_esqueleto_3d_vivo(pts_cal_3d, pts_cal_2d)
                    await websocket.send_json(evento_calibracion)
                    continue

                frame_id = int(payload.get("frame_id", int(time.time() * 1000) % 1000000))
                timestamp = float(payload.get("timestamp", time.time()))
                puntos_raw = payload.get("puntos")
                puntos_2d: Dict[str, Any] = dict(puntos_raw) if isinstance(puntos_raw, dict) else {}
                if isinstance(payload.get("landmarks_33"), list):
                    puntos_2d["landmarks_33"] = payload["landmarks_33"]
                puntos_mundo_raw = payload.get("puntos_mundo")
                puntos_3d: Dict[str, Any] = (
                    dict(puntos_mundo_raw) if isinstance(puntos_mundo_raw, dict) else puntos_2d
                )
                gesto_solicitado = str(payload.get("gesto_tecnico", "auto"))

                # 2. ESTADO ACTIVO: Registrar en el Búfer Temporal y buscar t0
                secuencia_extraida, telemetria = buffer_temporal.registrar_frame(
                    frame_id=frame_id,
                    timestamp=timestamp,
                    landmarks_2d=puntos_2d,
                    world_landmarks_3d=puntos_3d,
                    gesto_solicitado=gesto_solicitado,
                )

                if secuencia_extraida is None:
                    angulos_8_live = telemetria.get("metricas_frame", {}).get("angulos_cinematicos", [])
                    fase_live = _inferir_fase_en_vivo(telemetria, angulos_8_live)
                    angulos_dict_live = _mapear_8_angulos_a_dict(angulos_8_live)
                    fases_vivo_info = _construir_fases_en_vivo(
                        telemetria=telemetria,
                        fase_live=fase_live,
                        ang_dict=angulos_dict_live,
                        gesto_solicitado=gesto_solicitado,
                    )
                    respuesta_live = {
                        "tipo": "telemetria_frame",
                        "frame_id": frame_id,
                        "usuario_id": usuario_id_ws,
                        "estado_buffer": telemetria.get("estado_buffer", "ESCUCHANDO"),
                        "fase_detectada": fase_live,
                        "motivo_bloqueo": telemetria.get("motivo_bloqueo"),
                        "ratio_visibilidad_pct": telemetria.get("ratio_visibilidad_pct"),
                        "vis_rostro_avg": telemetria.get("vis_rostro_avg"),
                        "gesto_solicitado": gesto_solicitado,
                        "gesto_en_vivo": fases_vivo_info["gesto_en_vivo"],
                        "diagnostico_vivo": fases_vivo_info["diagnostico_vivo"],
                        "fases_en_vivo": fases_vivo_info,
                        "velocidad_pico_ms": fases_vivo_info["velocidad_pico_ms"],
                        "frames_en_buffer": telemetria.get("frames_en_buffer", 0),
                        "post_frames_restantes": telemetria.get("post_frames_restantes", 0),
                        "t0_frame_id": telemetria.get("t0_frame_id"),
                        "salto_vertical_cm": telemetria.get("metricas_frame", {}).get("salto_vertical_cm", 0.0),
                        "tiempo_vuelo_segundos": telemetria.get("metricas_frame", {}).get("tiempo_vuelo_segundos", 0.0),
                        "frame_despegue": telemetria.get("metricas_frame", {}).get("frame_despegue"),
                        "frame_aterrizaje": telemetria.get("metricas_frame", {}).get("frame_aterrizaje"),
                        "angulos_cinematicos": angulos_8_live,
                        "angulos": angulos_dict_live,
                        "skeleton_3d": _extraer_esqueleto_3d_vivo(puntos_3d, puntos_2d),
                        "L_torso": telemetria.get("metricas_frame", {}).get("L_torso"),
                        "ventana_angulos_25": buffer_temporal.obtener_ventana_angulos_25(),
                        "metricas_instantaneas": telemetria.get("metricas_frame", {}),
                    }
                    await websocket.send_json(respuesta_live)
                    continue

                # 3. Se completó t0 + post_frames: Reconstrucción 3D Temporal
                frames_crudos = secuencia_extraida["secuencia"]
                t0_idx = int(secuencia_extraida["t0_idx_relativo"])

                frames_procesados_3d = RECONSTRUCTOR_3D.reconstruir_y_suavizar_secuencia(frames_crudos)

                # 4. Pipeline Principal Biomecánico Modular (1_clasificador_gestos -> 2_motor_fisico -> 3_coach_experto)
                evaluacion_4fases = PipelineBiomecanicoPrincipal.ejecutar_pipeline(
                    frames_procesados=frames_procesados_3d,
                    t0_idx_relativo=t0_idx,
                    gesto_solicitado=gesto_solicitado,
                )

                if evaluacion_4fases.get("descartada", False):
                    await websocket.send_json({
                        "tipo": "secuencia_descartada",
                        "motivo": evaluacion_4fases.get("gesto_tecnico", "MOVIMIENTO NO CLASIFICADO"),
                        "detalle": evaluacion_4fases.get(
                            "motivo_descarte",
                            "Movimiento descartado por falta de evidencia deportiva.",
                        ),
                        "confianza": evaluacion_4fases.get("confianza_clasificacion", 0.0),
                        "scores_gestos": evaluacion_4fases.get("scores_gestos", {}),
                    })
                    buffer_temporal.preparar_espera_continua()
                    continue

                # 5. Matriz Experimental Científica (Ablación A vs B vs C)
                experimento_ablacion = LaboratorioAblacionCientifica.ejecutar_matriz_ablacion(
                    frames_crudos=frames_crudos,
                    frames_procesados_3d=frames_procesados_3d,
                    evaluacion_4fases=evaluacion_4fases,
                    t0_idx_relativo=t0_idx,
                )

                ventana_25 = evaluacion_4fases.get("ventana_angulos_25", [])
                angulos_t0 = ventana_25[min(len(ventana_25) - 1, 16)] if ventana_25 else []
                contador_saltos += 1

                paquete_resultado: Dict[str, Any] = {
                    "tipo": "evaluacion_secuencia_completa",
                    "sesion_id": sesion_id,
                    "usuario_id": usuario_id_ws,
                    "salto_index": contador_saltos,
                    "t0_frame_id": secuencia_extraida["t0_frame_id"],
                    "t0_timestamp": secuencia_extraida["t0_timestamp"],
                    "total_frames_analizados": len(frames_procesados_3d),
                    "gesto_detectado": evaluacion_4fases.get("gesto_detectado", evaluacion_4fases["gesto_tecnico"]),
                    "gesto_tecnico": evaluacion_4fases["gesto_tecnico"],
                    "confianza_clasificacion": evaluacion_4fases.get("confianza_clasificacion", 0.0),
                    "fase_detectada": "golpeo",
                    "score_global": evaluacion_4fases["score_global"],
                    "diagnostico_causa_raiz": evaluacion_4fases["diagnostico_causa_raiz"],
                    "voz_coach": evaluacion_4fases["voz_coach"],
                    "coach_voz_texto": evaluacion_4fases.get("coach_voz_texto", evaluacion_4fases["voz_coach"]),
                    "metricas_fisicas": evaluacion_4fases.get(
                        "metricas_fisicas",
                        {"tiempo_vuelo_segundos": 0.0, "salto_vertical_cm": 0.0},
                    ),
                    "salto_vertical_cm": evaluacion_4fases.get("salto_vertical_cm", 0.0),
                    "tiempo_vuelo_segundos": evaluacion_4fases.get("metricas_fisicas", {}).get("tiempo_vuelo_segundos", 0.0),
                    "frame_despegue": evaluacion_4fases.get("metricas_fisicas", {}).get("frame_despegue"),
                    "frame_aterrizaje": evaluacion_4fases.get("metricas_fisicas", {}).get("frame_aterrizaje"),
                    "angulos_cinematicos": angulos_t0,
                    "angulos": _mapear_8_angulos_a_dict(angulos_t0),
                    "cinematica_continua_33": evaluacion_4fases.get("cinematica_continua_33", {}),
                    "errores_detectados": evaluacion_4fases["errores_detectados"],
                    "frames_clave_fases": evaluacion_4fases["frames_clave_fases"],
                    "fases": evaluacion_4fases["fases"],
                    "ablacion": experimento_ablacion,
                    "vector_probabilidad_gestos": evaluacion_4fases.get("vector_probabilidad_gestos", {}),
                    "detalles_cinematicos": evaluacion_4fases.get("detalles_cinematicos", {}),
                    "video_replay_base64": evaluacion_4fases.get("video_replay_base64"),
                    "ventana_angulos_25": ventana_25,
                    "angulos_cinematicos_secuencia": evaluacion_4fases.get("angulos_cinematicos_secuencia", []),
                    "secuencia_cinematica_completa": evaluacion_4fases.get("secuencia_cinematica_completa", []),
                }

                await websocket.send_json(paquete_resultado)
                buffer_temporal.preparar_espera_continua()

            except WebSocketDisconnect:
                logger.info("WebSocket desconectado durante envío para sesión: %s", sesion_id)
                break
            except Exception as err_frame:
                logger.warning("Excepción controlada al procesar frame en sesión %s: %s", sesion_id, err_frame)
                continue

    except WebSocketDisconnect:
        logger.info("WebSocket cerrado para sesión: %s", sesion_id)
    except Exception as exc_ws:
        logger.warning("Error controlado en websocket_biomecanica (%s): %s", sesion_id, exc_ws)
    finally:
        SESIONES_BUFFER.pop(sesion_id, None)
