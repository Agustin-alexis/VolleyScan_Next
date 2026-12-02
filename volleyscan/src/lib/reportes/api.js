/**
 * lib/reportes/api.js — Reportes del entrenador (individual, grupal, por fechas).
 * Reutiliza `llamar` del historial: mismo token, prefijo /api/ia y nunca lanza.
 * Manda `tz` (getTimezoneOffset) para agrupar por día en la hora local del navegador.
 */
import { llamar } from "@/lib/historial/api";

export function obtenerReporteEntrenador({
    tipo,
    desde,
    hasta,
    atletaId = null,
    equipoId = null,
}) {
    const params = new URLSearchParams({
        tipo,
        desde,
        hasta,
        tz: String(new Date().getTimezoneOffset()),
    });
    if (atletaId != null && atletaId !== "") {
        params.set("atleta", String(atletaId));
    }
    if (equipoId != null && equipoId !== "" && equipoId !== "todos") {
        params.set("equipo", String(equipoId));
    }
    return llamar(`/reportes/entrenador?${params.toString()}`);
}
