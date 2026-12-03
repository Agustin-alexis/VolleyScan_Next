/**
 * lib/reportes/comparativas.js — Reporte completo de un deportista y comparativas del entrenador.
 * Reutiliza `llamar` del historial: mismo token (Bearer), prefijo /api/ia y nunca lanza ({ ok, status, data }).
 * En error, data.detail trae el motivo.
 */
import { llamar } from "@/lib/historial/api";

const qs = (obj) => {
    const p = new URLSearchParams();
    Object.entries(obj).forEach(([k, v]) => {
        if (v !== null && v !== undefined && v !== "") p.set(k, Array.isArray(v) ? v.join(",") : v);
    });
    const s = p.toString();
    return s ? `?${s}` : "";
};

const tz = () => new Date().getTimezoneOffset();

export const reporteDeportista = ({ atletaId, desde, hasta }) =>
    llamar(`/reportes/deportista${qs({ atleta: atletaId, desde, hasta, tz: tz() })}`);

/** tipo: "deportistas" | "equipos" | "partidos" | "periodos" */
export const compararReportes = ({ tipo, ids, equipoId, atletaId, ultimos, desde, hasta, desde2, hasta2 }) =>
    llamar(`/reportes/comparar${qs({ tipo, ids, equipo: equipoId, atleta: atletaId, ultimos, desde, hasta, desde2, hasta2, tz: tz() })}`);

export const LIMITES = { deportistas: 6, equipos: 4, partidos: 8, minimo: 2 };
