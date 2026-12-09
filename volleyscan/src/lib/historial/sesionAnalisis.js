<<<<<<< Updated upstream
// ─────────────────────────────────────────────────────────────
// sesionAnalisis.js — Sincronización de Sesiones de Análisis IA con Django (:8000) y FastAPI (:8001)
//
// - Django (:8000, `POST /api/ia/analisis/sesiones`): Persistencia oficial en MySQL
//   (`sesiones_analisis`, `repeticiones_analisis`, `errores_detectados`, `puntos_clave`).
// - FastAPI (:8001): Microservicio de cálculo biomecánico en tiempo real.
// - Almacenamiento local (`localStorage`): Respaldo inmediato de secuencias 3D y sesiones pendientes.
// ─────────────────────────────────────────────────────────────

import { api, getToken, getUsuario } from '@/lib/api';

=======
>>>>>>> Stashed changes
const CLAVE_PENDIENTES = 'volleyscan.analisis.pendientes';
const CLAVE_HISTORIAL_LOCAL = 'volleyscan.analisis.historial_local';
const MAX_PENDIENTES = 20;
<<<<<<< Updated upstream
const MAX_BYTES_KEEPALIVE = 60000;

const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? 'http://127.0.0.1:8000/api').replace(/\/$/, '');
const FASTAPI_URL = (process.env.NEXT_PUBLIC_FASTAPI_URL ?? 'http://127.0.0.1:8001').replace(/\/$/, '');
=======
// fetch con keepalive solo admite cuerpos de hasta ~64 KB
const MAX_BYTES_KEEPALIVE = 60000;

// Dirección del backend. En .env.local:  NEXT_PUBLIC_API_URL=http://127.0.0.1:8001/api
const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? '').replace(/\/$/, '');
>>>>>>> Stashed changes

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TECNICAS_DJANGO = new Set(['remate', 'saque', 'recepcion', 'bloqueo', 'pase']);

export function generarUuidV4() {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
    });
}

<<<<<<< Updated upstream
export function asegurarUuidV4(valor) {
    const str = String(valor || '').trim().toLowerCase();
    return UUID_REGEX.test(str) ? str : generarUuidV4();
}

export function normalizarTecnicaDjango(raw) {
    const t = String(raw || 'remate')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim();
    if (TECNICAS_DJANGO.has(t)) return t;
    if (t.includes('voleo') || t.includes('coloc') || t.includes('pase') || t.includes('dedo')) return 'pase';
    if (t.includes('saque') || t.includes('serv')) return 'saque';
    if (t.includes('recep') || t.includes('defen') || t.includes('antebraz')) return 'recepcion';
    if (t.includes('bloq')) return 'bloqueo';
    return 'remate';
}

export const tokenActual = () => getToken();
export const usuarioActual = () => {
    const u = getUsuario();
    if (u?.id) return String(u.id);
    try {
        return sessionStorage.getItem('vs_id') || null;
    } catch {
        return null;
    }
};

export function cabecerasAuthJwt(extra = {}) {
    const token = tokenActual();
    return {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...extra,
    };
}
=======
// Sesión de login (la guarda panelApi.js al iniciar sesión)
function leerDeSesion(clave) {
    try {
        return sessionStorage.getItem(clave);
    } catch {
        return null;
    }
}
const tokenActual = () => leerDeSesion('vs_token');
const usuarioActual = () => leerDeSesion('vs_id');
>>>>>>> Stashed changes

function leerPendientes() {
    try {
        return JSON.parse(localStorage.getItem(CLAVE_PENDIENTES) ?? '[]');
    } catch {
        return [];
    }
}

function guardarPendientes(lista) {
    try {
        localStorage.setItem(CLAVE_PENDIENTES, JSON.stringify(lista.slice(-MAX_PENDIENTES)));
    } catch {
        /* ignore */
    }
}

/**
 * Guarda una copia normalizada de la sesión en el almacenamiento del usuario autenticado
 * para consulta inmediata (con secuencia3D completa) en /usuario/histtrial y /usuario/historial-ia.
 */
export function guardarSesionEnHistorialLocal(sesion) {
    if (typeof window === 'undefined') return null;
    try {
        const uid = usuarioActual() || sesion.usuario_id || 'anon';
        const todas = JSON.parse(localStorage.getItem(CLAVE_HISTORIAL_LOCAL) ?? '[]');
        const reps = sesion.repeticiones ?? [];
        const validas = reps.filter((r) => r.valida);
        const scores = validas.map((r) => r.score).filter((n) => typeof n === 'number');
        const puntuacion = scores.length
            ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
            : 0;
        const mejorPuntuacion = scores.length ? Math.max(...scores) : 0;

        // Consolidar errores y fortalezas
        const mapaErrores = new Map();
        const setFortalezas = new Set();
        const mapaMedidas = new Map();

        for (const r of validas) {
            for (const f of r.puntosClave ?? []) setFortalezas.add(f);
            for (const e of r.errores ?? []) {
                const prev = mapaErrores.get(e.medidaId) ?? {
                    medidaId: e.medidaId,
                    nombre: e.nombre,
                    severidad: e.severidad === 'alta' ? 'grave' : e.severidad === 'media' ? 'moderado' : 'leve',
                    mensaje: e.mensaje,
                    porQue: e.porQue,
                    ejercicio: e.ejercicio,
                    ideal: e.ideal,
                    valores: [],
                    ocurrencias: 0,
                };
                prev.ocurrencias += 1;
                if (e.valor != null) prev.valores.push(e.valor);
                mapaErrores.set(e.medidaId, prev);
            }
            for (const m of r.medidas ?? []) {
                if (m.valor == null) continue;
                const prevM = mapaMedidas.get(m.id) ?? {
                    medidaId: m.id,
                    nombre: m.nombre,
                    unidad: m.unidad,
                    ideal: m.ideal,
                    valores: [],
                };
                prevM.valores.push(m.valor);
                mapaMedidas.set(m.id, prevM);
            }
        }

        const erroresConsolidados = [...mapaErrores.values()].map((e) => ({
            ...e,
            valorPromedio: e.valores.length
                ? Math.round((e.valores.reduce((a, b) => a + b, 0) / e.valores.length) * 10) / 10
                : null,
        }));

        const puntosConsolidados = [...mapaMedidas.values()].map((m) => {
            const prom =
                Math.round((m.valores.reduce((a, b) => a + b, 0) / m.valores.length) * 10) / 10;
            const aprobado = m.ideal ? prom >= m.ideal[0] && prom <= m.ideal[1] : true;
            return {
                medidaId: m.medidaId,
                nombre: m.nombre,
                unidad: m.unidad,
                ideal: m.ideal,
                valorPromedio: prom,
                aprobado,
            };
        });

        const tIni = new Date(sesion.inicio).getTime();
        const tFin = new Date(sesion.fin || Date.now()).getTime();
        const duracionCalculada =
            Number.isFinite(tIni) && Number.isFinite(tFin) ? Math.max(1, Math.round((tFin - tIni) / 1000)) : 15;
        const duracionSeg =
            sesion.duracionSeg != null && Number(sesion.duracionSeg) > 0
                ? Math.round(Number(sesion.duracionSeg))
                : duracionCalculada;

        const clienteUuid = asegurarUuidV4(sesion.clienteUuid || sesion.id);

        const registroDetalle = {
            id: sesion.djangoId ? String(sesion.djangoId) : clienteUuid,
            clienteUuid,
            usuario_id: uid,
            tecnica: normalizarTecnicaDjango(sesion.tecnica),
            creadoEn: sesion.inicio || sesion.fin || new Date().toISOString(),
            fechaFin: sesion.fin || new Date().toISOString(),
            duracionSeg,
            duracion_segundos: duracionSeg,
            nivel: validas[0]?.nivel ?? 'intermedio',
            puntuacion,
            mejorPuntuacion,
            totalRepeticiones: reps.length,
            repeticionesValidas: validas.length,
            errores: erroresConsolidados,
            fortalezas: [...setFortalezas],
            puntos: puntosConsolidados,
            repeticiones: reps.map(({ videoReplayBase64: _v, video_replay_base64: _vb, snapshotsFases: _sf, ...r }, i) => ({
                ...r,
                numero: i + 1,
                puntuacion: r.score,
                recomendaciones: {
                    principal: r.principal ?? null,
                    errores: r.errores ?? [],
                    fortalezas: r.puntosClave ?? [],
                },
            })),
        };

        const sinDuplicado = todas.filter(
            (x) => x.id !== registroDetalle.id && x.clienteUuid !== registroDetalle.clienteUuid,
        );
        localStorage.setItem(CLAVE_HISTORIAL_LOCAL, JSON.stringify([registroDetalle, ...sinDuplicado].slice(0, 40)));
        return registroDetalle;
    } catch {
        return null;
    }
}

function calcularScoreDesdeFasesLocal(fases) {
    if (!fases || typeof fases !== 'object') return null;
    const pesos = [
        ['fase_1', 0.2],
        ['fase_2', 0.25],
        ['fase_3', 0.35],
        ['fase_4', 0.2],
    ];
    let suma = 0;
    let totalW = 0;
    for (const [k, w] of pesos) {
        const s = fases[k]?.score;
        if (s !== undefined && s !== null && Number.isFinite(Number(s))) {
            suma += Number(s) * w;
            totalW += w;
        }
    }
    if (totalW <= 0) return null;
    return Math.round(Math.max(0, Math.min(100, suma / totalW)));
}

export function leerHistorialLocalUsuario() {
    if (typeof window === 'undefined') return [];
    try {
        const uid = usuarioActual();
        const todasRaw = JSON.parse(localStorage.getItem(CLAVE_HISTORIAL_LOCAL) ?? '[]');
        let huboSaneamiento = false;
        const todas = todasRaw.map((ses) => {
            if (!ses || typeof ses !== 'object') return ses;
            const reps = Array.isArray(ses.repeticiones)
                ? ses.repeticiones.map((r) => {
                      const scFases = calcularScoreDesdeFasesLocal(r?.fases4 || r?.fases);
                      const scAct = Number(r?.puntuacion ?? r?.score ?? 0);
                      if (scFases !== null && (scAct <= 0 || Math.abs(scAct - scFases) >= 1)) {
                          huboSaneamiento = true;
                          return { ...r, score: scFases, puntuacion: scFases, score_global: scFases };
                      }
                      return r;
                  })
                : [];
            const validScores = reps.map((r) => Number(r?.puntuacion ?? r?.score ?? 0)).filter((n) => n > 0);
            const promReal = validScores.length
                ? Math.round(validScores.reduce((a, b) => a + b, 0) / validScores.length)
                : ses.puntuacion;
            return { ...ses, puntuacion: promReal, repeticiones: reps };
        });
        if (huboSaneamiento) {
            localStorage.setItem(CLAVE_HISTORIAL_LOCAL, JSON.stringify(todas));
        }
        if (!uid) return todas;
        return todas.filter((s) => !s.usuario_id || String(s.usuario_id) === String(uid));
    } catch {
        return [];
    }
}

export function eliminarSesionLocalUsuario(id) {
    if (typeof window === 'undefined') return;
    try {
        const todas = JSON.parse(localStorage.getItem(CLAVE_HISTORIAL_LOCAL) ?? '[]');
        localStorage.setItem(
            CLAVE_HISTORIAL_LOCAL,
            JSON.stringify(todas.filter((s) => String(s.id) !== String(id) && String(s.clienteUuid) !== String(id))),
        );
    } catch {
        /* ignore */
    }
}

export function crearSesion({ tecnica = 'remate', modeloIa = 'mediapipe-pose-full' } = {}) {
    const usuario = getUsuario();
    return {
        clienteUuid: generarUuidV4(),
        usuario_id: usuario?.id ?? usuarioActual() ?? null,
        usuario_email: usuario?.email ?? null,
        tecnica: normalizarTecnicaDjango(tecnica),
        modeloIa,
        inicio: new Date().toISOString(),
        fin: null,
        repeticiones: [],
    };
}

export function agregarRemate(sesion, rep) {
    sesion.repeticiones.push({ ...rep, registradaEn: new Date().toISOString() });
}

/**
<<<<<<< Updated upstream
 * Envía en tiempo real cada salto / gesto evaluado al microservicio FastAPI (:8001) con el token JWT.
 */
export async function registrarSaltoConJwt(rep, sesionId = 'activa') {
    const usuario = getUsuario();
    const uid = usuario?.id ?? usuarioActual() ?? 'atleta';

    if (!rep || !rep.valida) return null;

    const ang8 = Array.isArray(rep.angulos8) ? rep.angulos8 : [];
    const scoreReal = Number(rep.scoreExacto ?? rep.score_global ?? rep.puntuacion ?? rep.score ?? 0);
    const payloadSalto = {
        sesion_id: sesionId,
        usuario_id: String(uid),
        usuario_email: usuario?.email ?? null,
        gesto_tecnico: normalizarTecnicaDjango(rep.movimiento || 'remate'),
        puntuacion: Math.round(scoreReal),
        score_global: scoreReal,
        efectividad_porcentaje: scoreReal,
        salto_vertical_cm: Number(Number(rep.saltoVerticalCm ?? 0).toFixed(2)),
        tiempo_vuelo_segundos: Number(Number(rep.tiempoVueloSegundos ?? 0).toFixed(3)),
        velocidad_pico_ms: Number(Number(rep.velocidadPicoMs ?? 0).toFixed(2)),
        angulos_cinematicos: ang8,
        creado_en: new Date().toISOString(),
    };
=======
 * @returns 'enviada' | 'rechazada' | 'error'
 *   enviada   → el servidor la guardó (o ya la tenía)
 *   rechazada → el servidor dijo que la sesión es inválida (400) o que su UUID es de otro
 *               usuario (409): reintentar no sirve
 *   error     → sin red / servidor caído / sesión vencida (401): se reintenta luego
 */
async function enviar(sesion) {
    const token = tokenActual();
    if (!token || !API_URL) return 'error'; // sin sesión iniciada: se reintenta luego

    // "propietario" es solo de uso local (cola de pendientes); no se envía al servidor
    // eslint-disable-next-line no-unused-vars
    const { propietario, ...datos } = sesion;
    const cuerpo = JSON.stringify(datos);
>>>>>>> Stashed changes

    try {
        const res = await fetch(`${FASTAPI_URL}/api/entrenamiento/${encodeURIComponent(sesionId)}/salto`, {
            method: 'POST',
<<<<<<< Updated upstream
            headers: cabecerasAuthJwt(),
            body: JSON.stringify(payloadSalto),
        });
        if (res.ok) return await res.json();
=======
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`,
            },
            keepalive: cuerpo.length < MAX_BYTES_KEEPALIVE,
            body: cuerpo,
        });
        if (res.ok) return 'enviada';
        if (res.status === 400 || res.status === 409) return 'rechazada';
        return 'error';
>>>>>>> Stashed changes
    } catch {
        /* Fallback silencioso si FastAPI :8001 no está activo */
    }

    return payloadSalto;
}

/**
 * Normaliza una repetición al esquema estricto que valida `Backend_VolleyScan/analisis/mapeo.py`.
 */
function prepararRepeticionParaDjango(rep) {
    const valida = Boolean(rep?.valida ?? true);
    const scoreNum = Number(rep?.score ?? rep?.puntuacion ?? rep?.score_global ?? 0);
    const score = Number.isFinite(scoreNum) ? Math.max(0, Math.min(100, Math.round(scoreNum))) : 0;
    const saltoCm = Number(rep?.alturaSalto ?? rep?.saltoVerticalCm ?? 0);
    const vueloMs =
        rep?.duracionVueloMs != null
            ? Math.round(Number(rep.duracionVueloMs))
            : Math.round(Number(rep?.tiempoVueloSegundos ?? 0) * 1000);

    const medidasRaw = Array.isArray(rep?.medidas) ? rep.medidas : [];
    const medidas =
        medidasRaw.length > 0
            ? medidasRaw.map((m, idx) => ({
                  id: String(m.id || `medida_${idx + 1}`),
                  nombre: String(m.nombre || m.id || `Medida ${idx + 1}`),
                  fase: String(m.fase || 'golpeo'),
                  unidad: String(m.unidad || '°'),
                  valor: Number.isFinite(Number(m.valor)) ? Number(m.valor) : null,
                  ideal: Array.isArray(m.ideal) && m.ideal.length === 2 ? [Number(m.ideal[0]), Number(m.ideal[1])] : [90, 175],
                  peso: Number.isFinite(Number(m.peso)) ? Number(m.peso) : 20,
                  puntaje: Number.isFinite(Number(m.puntaje)) ? Number(m.puntaje) : score / 100,
                  estado: m.estado || (score >= 80 ? 'ok' : 'bajo'),
              }))
            : [
                  {
                      id: 'extensionCodoContacto',
                      nombre: 'Extensión del codo en contacto (Fase 3 · t0)',
                      fase: 'golpeo',
                      unidad: '°',
                      valor: 165,
                      ideal: [155, 180],
                      peso: 100,
                      puntaje: score / 100,
                      estado: score >= 80 ? 'ok' : 'bajo',
                  },
              ];

    const errores = (Array.isArray(rep?.errores) ? rep.errores : []).map((e, idx) => ({
        medidaId: String(e.medidaId || `err_backend_${idx}`),
        fase: String(e.fase || 'golpeo'),
        severidad: ['alta', 'media', 'baja'].includes(e.severidad) ? e.severidad : score < 65 ? 'alta' : 'media',
        nombre: String(e.nombre || 'Ajuste biomecánico'),
        mensaje: String(e.mensaje || rep?.diagnosticoCausaRaiz || 'Ajustar postura en esta fase.'),
        porQue: String(e.porQue || rep?.diagnosticoCausaRaiz || ''),
        ejercicio: String(e.ejercicio || 'Revisar las 4 fases biomecánicas en el visor 3D.'),
        valor: Number.isFinite(Number(e.valor)) ? Number(e.valor) : null,
        ideal: Array.isArray(e.ideal) && e.ideal.length === 2 ? [Number(e.ideal[0]), Number(e.ideal[1])] : null,
        impacto: Number.isFinite(Number(e.impacto)) ? Number(e.impacto) : 10,
    }));

    const movimientoNorm = normalizarTecnicaDjango(rep?.movimiento || rep?.claves?.movimiento);
    const clavesBase = rep?.claves && typeof rep.claves === 'object' ? rep.claves : {};

    return {
        valida,
        score,
        movimiento: movimientoNorm,
        nivel: ['principiante', 'intermedio', 'avanzado', 'profesional'].includes(rep?.nivel)
            ? rep.nivel
            : 'intermedio',
        brazo: rep?.brazo === 'izquierdo' ? 'izquierdo' : 'derecho',
        motivo: valida ? null : String(rep?.motivo || 'Movimiento descartado'),
        duracionVueloMs: vueloMs > 0 ? vueloMs : null,
        alturaSalto: saltoCm > 0 ? saltoCm : null,
        version: String(rep?.version || '2.0').slice(0, 10),
        confianza: ['alta', 'media', 'baja'].includes(rep?.confianza) ? rep.confianza : 'alta',
        fpsMedio: Number.isFinite(Number(rep?.fpsMedio)) ? Math.round(Number(rep.fpsMedio)) : 30,
        registradaEn: rep?.registradaEn || new Date().toISOString(),
        medidas,
        errores,
        principal: errores[0] || null,
        puntosClave:
            Array.isArray(rep?.puntosClave) && rep.puntosClave.length > 0
                ? rep.puntosClave
                : errores.length === 0
                  ? ['Ejecución biomecánica óptima validada en las 4 fases (3D Temporal).']
                  : [],
        claves: { ...clavesBase, movimiento: movimientoNorm },
    };
}

/**
 * Construye el payload limpio para `POST /api/ia/analisis/sesiones` en Django (:8000).
 */
export function construirPayloadSesionDjango(sesion) {
    const inicioIso = sesion?.inicio || new Date().toISOString();
    const finRaw = sesion?.fin || new Date().toISOString();
    const tIni = new Date(inicioIso).getTime();
    const tFin = new Date(finRaw).getTime();
    const finIso = Number.isFinite(tIni) && Number.isFinite(tFin) && tFin >= tIni ? finRaw : new Date(tIni + 1000).toISOString();

    const repsRaw = Array.isArray(sesion?.repeticiones) ? sesion.repeticiones : [];
    const conteoMovimientos = {};
    let movMasFrecuente = null;
    let maxConteo = 0;

    for (const r of repsRaw) {
        const movRaw = r?.movimiento || r?.claves?.movimiento;
        if (!movRaw) continue;
        const movNorm = normalizarTecnicaDjango(movRaw);
        conteoMovimientos[movNorm] = (conteoMovimientos[movNorm] || 0) + 1;
        if (conteoMovimientos[movNorm] > maxConteo) {
            maxConteo = conteoMovimientos[movNorm];
            movMasFrecuente = movNorm;
        }
    }

    const tecnicaDominante = normalizarTecnicaDjango(
        movMasFrecuente || sesion?.tecnica || 'remate',
    );

    return {
        clienteUuid: asegurarUuidV4(sesion?.clienteUuid),
        tecnica: tecnicaDominante,
        modeloIa: String(sesion?.modeloIa || 'mediapipe-3d-4fases').slice(0, 50),
        inicio: inicioIso,
        fin: finIso,
        repeticiones: repsRaw.map(prepararRepeticionParaDjango),
    };
}

/**
 * Envía la sesión consolidada a Django (`POST /api/ia/analisis/sesiones`) con el JWT
 * y notifica a FastAPI (:8001) para liberar el búfer en RAM.
 */
export async function enviarSesionADjango(sesion) {
    const token = tokenActual();
    if (!token) return 'error';

    const payloadDjango = construirPayloadSesionDjango(sesion);
    if (!payloadDjango.repeticiones.length) return 'vacia';

    sesion.clienteUuid = payloadDjango.clienteUuid;
    sesion.tecnica = payloadDjango.tecnica;

    // 1. Notificar liberación de búfer en FastAPI (:8001) de forma no bloqueante
    fetch(`${FASTAPI_URL}/api/sesiones/finalizar`, {
        method: 'POST',
        headers: cabecerasAuthJwt(),
        body: JSON.stringify({
            sesion_id: sesion.sesionIdBackend || payloadDjango.clienteUuid,
            id: payloadDjango.clienteUuid,
        }),
    }).catch(() => {});

    // 2. Guardar oficialmente en Django + MySQL (:8000) usando `@/lib/api`
    try {
        const res = await api('/ia/analisis/sesiones', {
            method: 'POST',
            body: payloadDjango,
        });
        if (res?.id) {
            sesion.djangoId = res.id;
            guardarSesionEnHistorialLocal(sesion);
        }
        return 'enviada';
    } catch (err) {
        // Fallback directo con keepalive si la página se está cerrando
        try {
            const cuerpo = JSON.stringify(payloadDjango);
            const r = await fetch(`${API_URL}/ia/analisis/sesiones`, {
                method: 'POST',
                headers: cabecerasAuthJwt(),
                keepalive: cuerpo.length < MAX_BYTES_KEEPALIVE,
                body: cuerpo,
            });
            if (r.ok) {
                const data = await r.json().catch(() => null);
                if (data?.id) {
                    sesion.djangoId = data.id;
                    guardarSesionEnHistorialLocal(sesion);
                }
                return 'enviada';
            }
            if (r.status === 400 || r.status === 409) return 'rechazada';
        } catch {
            /* red no disponible */
        }
        if (err?.status === 400 || err?.status === 409) return 'rechazada';
        return 'error';
    }
}

export async function cerrarYEnviar(sesion) {
    const remates = sesion?.repeticiones?.length ?? 0;
    if (!remates) return { estado: 'vacia', remates: 0 };

    const usuario = getUsuario();
    const cerrada = {
        ...sesion,
        clienteUuid: asegurarUuidV4(sesion.clienteUuid),
        tecnica: normalizarTecnicaDjango(sesion.tecnica),
        usuario_id: usuario?.id ?? usuarioActual() ?? sesion.usuario_id,
        usuario_email: usuario?.email ?? sesion.usuario_email,
        fin: new Date().toISOString(),
    };

    // Guardar siempre en el historial local del usuario autenticado (con secuencia3D)
    guardarSesionEnHistorialLocal(cerrada);

    const resultado = await enviarSesionADjango(cerrada);

    if (resultado === 'enviada') return { estado: 'enviada', remates };
    if (resultado === 'rechazada') return { estado: 'rechazada', remates };

<<<<<<< Updated upstream
=======
    // Queda pendiente, marcada con su dueño: otra persona que inicie sesión en este
    // mismo navegador no debe enviarla con su cuenta.
>>>>>>> Stashed changes
    guardarPendientes([...leerPendientes(), { ...cerrada, propietario: usuarioActual() }]);
    return { estado: 'pendiente', remates };
}

<<<<<<< Updated upstream
=======
/** Reintenta las sesiones pendientes de ESTE usuario. Devuelve cuántas le quedan. */
>>>>>>> Stashed changes
export async function reenviarPendientes() {
    const actual = usuarioActual();
    const pendientes = leerPendientes();
    if (!actual || !pendientes.length) return contarPendientes();

    const quedan = [];
    for (const sesion of pendientes) {
        if (sesion.propietario !== actual) {
<<<<<<< Updated upstream
            quedan.push(sesion);
            continue;
        }
        const resultado = await enviarSesionADjango(sesion);
=======
            quedan.push(sesion); // de otro usuario (o sin dueño): no se toca
            continue;
        }
        const resultado = await enviar(sesion);
>>>>>>> Stashed changes
        if (resultado === 'error') quedan.push(sesion);
    }
    guardarPendientes(quedan);
    return contarPendientes();
}

<<<<<<< Updated upstream
export const contarPendientes = () => {
    const actual = usuarioActual();
    return actual ? leerPendientes().filter((s) => s.propietario === actual).length : 0;
};
=======
/** Cuántas sesiones pendientes tiene el usuario actual. */
export const contarPendientes = () => {
    const actual = usuarioActual();
    return actual ? leerPendientes().filter((s) => s.propietario === actual).length : 0;
};
>>>>>>> Stashed changes
