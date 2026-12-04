/**
 * Utilidades de formateo y exportación (CSV, JSON, PDF) para Reportes.
 * Respeta las casillas "Incluir" y nunca exporta fotoUrl, alertas,
 * porRevisar, correos ni notas privadas.
 */

export function limpiarErrorNombre(nombre) {
    if (!nombre) return "—";
    const limpio = String(nombre).replace(/_/g, " ").trim();
    if (!limpio) return "—";
    return limpio.charAt(0).toUpperCase() + limpio.slice(1);
}

export function fmtFecha(s) {
    if (!s) return "—";
    const d = new Date(`${s}T00:00:00`);
    if (Number.isNaN(d.getTime())) return s;
    return d.toLocaleDateString("es-CO", { day: "2-digit", month: "2-digit", year: "numeric" });
}

export function fmtPct(valor, total = null) {
    if (total === 0 || valor == null) return "—";
    return `${valor}%`;
}

export function fmtValor(valor, fallback = "—") {
    return valor == null ? fallback : String(valor);
}

export function fmtEstado(estado, restringido = false) {
    if (restringido) return "No comparte su análisis";
    if (estado == null) return "—";
    const mapa = { activo: "Activo", inactivo: "Inactivo", sin_datos: "Sin datos" };
    return mapa[estado] || estado;
}

function celdaCsv(v) {
    const t = v == null ? "" : String(v);
    return /[";\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}

function descargar(nombreArchivo, contenido, mime) {
    const url = URL.createObjectURL(new Blob([contenido], { type: mime }));
    const a = document.createElement("a");
    a.href = url;
    a.download = nombreArchivo;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function nombreBase(reporte) {
    const desde = reporte?.periodo?.desde || "inicio";
    const hasta = reporte?.periodo?.hasta || "fin";
    return `volleyscan-reporte-${reporte?.tipo || "general"}_${desde}_a_${hasta}`;
}

function resumenKpisFiltrado(reporte, checks) {
    const k = reporte?.kpis || {};
    const out = {
        deportistas: k.deportistas ?? 0,
        activos: k.activos,
    };
    if (checks.Rendimiento) {
        out.analisis = k.analisis;
        out.analisisDelta = k.analisisDelta;
        out.puntuacionMedia = k.puntuacionMedia;
        out.puntuacionDelta = k.puntuacionDelta;
    }
    if (checks.Asistencia) {
        out.asistencia = k.asistencia;
        out.asistenciaDelta = k.asistenciaDelta;
        out.asistenciaPresentes = k.asistenciaPresentes;
        out.asistenciaAusencias = k.asistenciaAusencias;
        out.asistenciaJustificadas = k.asistenciaJustificadas;
    }
    if (checks.Ejercicios) {
        out.cumplimiento = k.ejerciciosTotales === 0 ? null : k.cumplimiento;
        out.cumplimientoDelta = k.cumplimientoDelta;
        out.ejerciciosHechos = k.ejerciciosHechos;
        out.ejerciciosTotales = k.ejerciciosTotales;
    }
    return out;
}

export function construirJsonLimpio(reporte, checks) {
    const salida = {
        tipo: reporte.tipo,
        periodo: reporte.periodo,
        entrenador: reporte.entrenador,
        equipo: reporte.equipo,
        generado: reporte.generado,
        excluidos: reporte.excluidos,
        analisis_restringido: reporte.analisis_restringido,
        secciones_restringidas: reporte.secciones_restringidas,
        kpis: resumenKpisFiltrado(reporte, checks),
    };

    if (checks.Rendimiento) {
        salida.porTecnica = reporte.porTecnica || [];
    }

    if (reporte.tipo === "fechas") {
        salida.evolucion = (reporte.evolucion || []).map((p) => {
            const fila = { desde: p.desde, hasta: p.hasta };
            if (checks.Rendimiento) {
                fila.sesiones = p.sesiones;
                fila.promedio = p.promedio;
            }
            if (checks.Asistencia) {
                fila.asistencia = p.asistencia;
                fila.asistenciaPresentes = p.asistenciaPresentes;
                fila.asistenciaAusencias = p.asistenciaAusencias;
                fila.asistenciaJustificadas = p.asistenciaJustificadas;
            }
            if (checks.Ejercicios) {
                fila.cumplimiento = p.ejerciciosTotales === 0 ? null : p.cumplimiento;
                fila.ejerciciosHechos = p.ejerciciosHechos;
                fila.ejerciciosTotales = p.ejerciciosTotales;
            }
            return fila;
        });
    } else {
        salida.deportistas = (reporte.deportistas || []).map((d) => {
            const fila = {
                id: d.id,
                nombre: d.nombre,
                apellido: d.apellido,
                posicion: d.posicion,
                nivel: d.nivel,
                analisisRestringido: d.analisisRestringido,
                seccionesRestringidas: d.seccionesRestringidas,
                estado: d.estado,
                ultimaActividad: d.ultimaActividad,
                diasSinActividad: d.diasSinActividad,
            };
            if (checks.Rendimiento) {
                fila.sesiones = d.sesiones;
                fila.promedio = d.promedio;
                fila.mejor = d.mejor;
                fila.delta = d.delta;
            }
            if (checks.Asistencia) {
                fila.asistencia = d.asistencia;
                fila.asistio = d.asistio;
                fila.falto = d.falto;
                fila.justificadas = d.justificadas;
                fila.eventosConLista = d.eventosConLista;
            }
            if (checks.Ejercicios) {
                fila.cumplimiento = d.ejerciciosTotales === 0 ? null : d.cumplimiento;
                fila.ejerciciosHechos = d.ejerciciosHechos;
                fila.ejerciciosTotales = d.ejerciciosTotales;
            }
            return fila;
        });
    }

    if (checks.Errores) {
        salida.erroresFrecuentes = (reporte.erroresFrecuentes || []).map((e) => ({
            ...e,
            nombre: limpiarErrorNombre(e.nombre),
        }));
    }
    if (checks.Recomendaciones) {
        salida.recomendaciones = (reporte.recomendaciones || []).map((r) => ({
            ...r,
            error: limpiarErrorNombre(r.error),
        }));
    }
    return salida;
}

export function exportarJSON(reporte, checks) {
    const limpio = construirJsonLimpio(reporte, checks);
    descargar(`${nombreBase(reporte)}.json`, JSON.stringify(limpio, null, 2), "application/json;charset=utf-8");
}

export function exportarCSV(reporte, checks) {
    const bloques = [];

    if (reporte.tipo === "fechas") {
        const cab = ["Fecha"];
        if (checks.Rendimiento) cab.push("Sesiones IA", "Promedio");
        if (checks.Asistencia) cab.push("Asistencia (%)", "Presentes", "Ausencias", "Justificadas");
        if (checks.Ejercicios) cab.push("Cumplimiento (%)", "Ejercicios hechos", "Ejercicios totales");
        bloques.push(cab);
        for (const p of reporte.evolucion || []) {
            const fila = [p.desde];
            if (checks.Rendimiento) fila.push(p.sesiones ?? "", p.promedio ?? "");
            if (checks.Asistencia) {
                fila.push(p.asistencia ?? "", p.asistenciaPresentes ?? "", p.asistenciaAusencias ?? "", p.asistenciaJustificadas ?? "");
            }
            if (checks.Ejercicios) {
                const cump = p.ejerciciosTotales === 0 ? "" : (p.cumplimiento ?? "");
                fila.push(cump, p.ejerciciosHechos ?? "", p.ejerciciosTotales ?? "");
            }
            bloques.push(fila);
        }
    } else {
        const cab = ["Deportista", "Posición", "Nivel", "Estado"];
        if (checks.Rendimiento) cab.push("Análisis IA", "Puntuación media", "Mejor", "Variación");
        if (checks.Asistencia) cab.push("Asistencia (%)", "Asistió", "Faltó", "Justificadas");
        if (checks.Ejercicios) cab.push("Cumplimiento (%)", "Ejercicios hechos", "Ejercicios totales");
        bloques.push(cab);
        for (const d of reporte.deportistas || []) {
            const rest = Boolean(d.analisisRestringido);
            const fila = [`${d.nombre} ${d.apellido}`.trim(), d.posicion ?? "", d.nivel ?? "", fmtEstado(d.estado, rest)];
            if (checks.Rendimiento) {
                fila.push(
                    rest ? "No comparte su análisis" : (d.sesiones ?? ""),
                    rest ? "" : (d.promedio ?? ""),
                    rest ? "" : (d.mejor ?? ""),
                    rest ? "" : (d.delta ?? ""),
                );
            }
            if (checks.Asistencia) {
                fila.push(d.asistencia ?? "", d.asistio ?? "", d.falto ?? "", d.justificadas ?? "");
            }
            if (checks.Ejercicios) {
                const cump = d.ejerciciosTotales === 0 ? "" : (d.cumplimiento ?? "");
                fila.push(cump, d.ejerciciosHechos ?? "", d.ejerciciosTotales ?? "");
            }
            bloques.push(fila);
        }
    }

    if (checks.Errores && (reporte.erroresFrecuentes || []).length > 0) {
        bloques.push([], ["Errores frecuentes", "Severidad", "Sesiones", "Ocurrencias", "Impacto"]);
        for (const e of reporte.erroresFrecuentes) {
            bloques.push([limpiarErrorNombre(e.nombre), e.severidad, e.sesiones, e.ocurrencias, e.impacto ?? ""]);
        }
    }

    if (checks.Recomendaciones && (reporte.recomendaciones || []).length > 0) {
        bloques.push([], ["Recomendación", "Error asociado", "Severidad"]);
        for (const r of reporte.recomendaciones) {
            bloques.push([r.mensaje, limpiarErrorNombre(r.error), r.severidad]);
        }
    }

    // BOM UTF-8 + ";" para Excel en español
    const texto = "\uFEFF" + bloques.map((f) => f.map(celdaCsv).join(";")).join("\r\n");
    descargar(`${nombreBase(reporte)}.csv`, texto, "text/csv;charset=utf-8");
}

export function exportarPDF() {
    window.print();
}

export function exportarComparativaCSV(datos) {
    if (!datos || !Array.isArray(datos.tabla) || !Array.isArray(datos.items)) return;

    const nombreItem = (it) =>
        datos.tipo === "deportistas"
            ? `${it.nombre || ""} ${it.apellido || ""}`.trim()
            : (it.nombre || "");

    const dos = datos.items.length === 2;
    const cab = ["Métrica", ...datos.items.map(nombreItem)];
    if (dos) cab.push("Diferencia");

    const filas = [cab];
    for (const f of datos.tabla) {
        const fila = [
            f.titulo,
            ...f.valores.map((v) => {
                if (v.valor == null) return "";
                const num = String(v.valor).replace(".", ",");
                return f.unidad === "%" ? `${num}%` : num;
            }),
        ];
        if (dos) {
            if (f.diferencia == null) fila.push("");
            else if (f.diferencia === 0) fila.push("igual");
            else {
                const signo = f.diferencia > 0 ? "+" : "";
                const val = String(f.diferencia).replace(".", ",");
                fila.push(`${signo}${val}${f.unidad === "%" ? " pts" : ""}`);
            }
        }
        filas.push(fila);
    }

    const desde = datos.periodo?.desde || "inicio";
    const hasta = datos.periodo?.hasta || "fin";
    const texto = "\uFEFF" + filas.map((r) => r.map(celdaCsv).join(";")).join("\r\n");
    descargar(
        `volleyscan-comparativa-${datos.tipo || "general"}_${desde}_a_${hasta}.csv`,
        texto,
        "text/csv;charset=utf-8",
    );
}
