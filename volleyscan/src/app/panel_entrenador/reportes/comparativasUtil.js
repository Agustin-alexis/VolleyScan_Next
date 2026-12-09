/** Formateo compartido por DetalleDeportista y Comparar. null = no hay dato → siempre "—", nunca 0. */

export const COLORES = ["#8b5cf6", "#3b82f6", "#10b981", "#f59e0b", "#ec4899", "#14b8a6", "#f97316", "#84cc16"];

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

export const nombreCompleto = (d) => `${d?.nombre ?? ""} ${d?.apellido ?? ""}`.trim();

export function iniciales(texto) {
    const p = String(texto || "?").trim().split(/\s+/);
    return ((p[0]?.[0] ?? "?") + (p[1]?.[0] ?? "")).toUpperCase();
}

/** Número con coma decimal; unidad "%" pegada, otras separadas. */
export function fmtVal(v, unidad = "") {
    if (v == null) return "—";
    const n = Number.isInteger(v) ? String(v) : String(Math.round(v * 10) / 10).replace(".", ",");
    if (unidad === "%") return `${n}%`;
    return unidad ? `${n} ${unidad}` : n;
}

export function fmtDia(iso) {
    if (!iso) return "—";
    const [a, m, d] = String(iso).slice(0, 10).split("-").map(Number);
    if (!a || !m || !d) return String(iso);
    return `${d} ${MESES[m - 1]}`;
}

export function fmtDiaAnio(iso) {
    if (!iso) return "—";
    const [a, m, d] = String(iso).slice(0, 10).split("-").map(Number);
    if (!a || !m || !d) return String(iso);
    return `${d} ${MESES[m - 1]} ${a}`;
}

/** Fecha local "AAAA-MM-DD" (no usa toISOString: en la noche de Colombia daría el día siguiente). */
export function isoLocal(offsetDias = 0) {
    const d = new Date();
    d.setDate(d.getDate() + offsetDias);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function sumarDias(iso, n) {
    const [a, m, d] = iso.split("-").map(Number);
    const f = new Date(a, m - 1, d + n);
    return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, "0")}-${String(f.getDate()).padStart(2, "0")}`;
}

export function diasEntre(desde, hasta) {
    return Math.floor((new Date(`${hasta}T00:00:00`) - new Date(`${desde}T00:00:00`)) / 86400000) + 1;
}

export const NOMBRE_ESTADO = { presente: "Presente", tarde: "Tarde", ausente: "Ausente", justificado: "Justificado" };
export const NOMBRE_TECNICA = { remate: "Remate", saque: "Saque", recepcion: "Recepción", bloqueo: "Bloqueo", pase: "Pase" };
