"use client";

import { fmtEstado, fmtFecha, fmtPct, fmtValor, limpiarErrorNombre } from "./exportar";

function Sparkline({ evolucion, w = 480, h = 76 }) {
    const puntos = (evolucion || []).filter((p) => p.promedio != null);
    if (puntos.length === 0) {
        return <p className="rep-muted">Sin datos de rendimiento en este rango.</p>;
    }
    if (puntos.length === 1) {
        return (
            <p className="rep-muted">
                1 punto registrado ({fmtFecha(puntos[0].desde)}): <b>{puntos[0].promedio}%</b>
            </p>
        );
    }
    const pad = 6;
    const vals = puntos.map((p) => p.promedio);
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const xp = (i) => pad + (i * (w - pad * 2)) / (puntos.length - 1);
    const yp = (v) => h - pad - ((v - min) / (max - min || 1)) * (h - pad * 2);
    const d = puntos.map((p, i) => `${i === 0 ? "M" : "L"}${xp(i)},${yp(p.promedio)}`).join(" ");
    const area = `${d} L${xp(puntos.length - 1)},${h} L${xp(0)},${h} Z`;
    const mostrarPuntos = puntos.length <= 45;

    return (
        <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="sparkline-lg">
            <defs>
                <linearGradient id="repGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3b82f6" stopOpacity=".35" />
                    <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
                </linearGradient>
            </defs>
            <path d={area} fill="url(#repGrad)" />
            <path d={d} fill="none" stroke="#3b82f6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            {mostrarPuntos && puntos.map((p, i) => (
                <circle key={p.desde} cx={xp(i)} cy={yp(p.promedio)} r="2.8" fill="#60a5fa" />
            ))}
        </svg>
    );
}

export default function VistaPrevia({ reporte, checks, cargando, error, onReintentar }) {
    if (cargando) {
        return <section className="panel rep-state">Cargando reporte...</section>;
    }
    if (error) {
        return (
            <section className="panel rep-state rep-state--err">
                <p>{error}</p>
                <button className="btn-sec no-print" onClick={onReintentar}>Reintentar</button>
            </section>
        );
    }
    if (!reporte) {
        return <section className="panel rep-state">No hay datos para mostrar.</section>;
    }

    const k = reporte.kpis || {};
    const tituloTipo = reporte.tipo === "individual"
        ? "Individual"
        : reporte.tipo === "grupal"
            ? "Grupal"
            : "Por fechas";
    const subtitulo = reporte.tipo === "individual" && reporte.deportista
        ? `${reporte.deportista.nombre} ${reporte.deportista.apellido}`.trim()
        : reporte.equipo
            ? `Equipo: ${reporte.equipo.nombre}`
            : "Todos tus deportistas";

    return (
        <section className="rep-printable">
            <article className="panel" style={{ marginBottom: "16px" }}>
                <header className="rep-head-preview">
                    <div>
                        <p className="rep-title-lg">Reporte {tituloTipo}</p>
                        <p className="rep-sub-lg">
                            {subtitulo} · {fmtFecha(reporte.periodo?.desde)} – {fmtFecha(reporte.periodo?.hasta)}
                        </p>
                    </div>
                </header>

                {reporte.analisis_restringido && (
                    <aside className="rep-aviso rep-aviso--warn">
                        <i className="fa-solid fa-lock"></i>
                        <span>
                            No comparte su análisis de IA (Rendimiento, Errores y Recomendaciones restringidos).
                            Se muestran Asistencia y Ejercicios.
                        </span>
                    </aside>
                )}

                {!reporte.analisis_restringido && reporte.excluidos > 0 && (
                    <aside className="rep-aviso">
                        <i className="fa-solid fa-circle-info"></i>
                        <span>
                            {reporte.excluidos} {reporte.excluidos === 1 ? "deportista no comparte" : "deportistas no comparten"} su análisis de IA y sus métricas de rendimiento se omiten.
                        </span>
                    </aside>
                )}

                <section className="fp-grid">
                    {checks.Rendimiento && (
                        <>
                            <article className="fp-stat">
                                <p className="fp-stat-val" style={{ color: "var(--green)" }}>
                                    {reporte.analisis_restringido ? "No comparte su análisis" : fmtPct(k.puntuacionMedia)}
                                </p>
                                <p className="fp-stat-key">Rendimiento promedio</p>
                            </article>
                            <article className="fp-stat">
                                <p className="fp-stat-val" style={{ color: "var(--blue2)" }}>
                                    {fmtValor(k.analisis)}
                                </p>
                                <p className="fp-stat-key">Sesiones analizadas</p>
                            </article>
                        </>
                    )}
                    {checks.Asistencia && (
                        <article className="fp-stat">
                            <p className="fp-stat-val" style={{ color: "var(--accent2)" }}>
                                {fmtPct(k.asistencia)}
                            </p>
                            <p className="fp-stat-key">
                                Asistencia ({k.asistenciaPresentes ?? 0} presentes · {k.asistenciaAusencias ?? 0} ausencias)
                            </p>
                        </article>
                    )}
                    {checks.Ejercicios && (
                        <article className="fp-stat">
                            <p className="fp-stat-val" style={{ color: "var(--purple2)" }}>
                                {fmtPct(k.cumplimiento, k.ejerciciosTotales)}
                            </p>
                            <p className="fp-stat-key">
                                Ejercicios ({k.ejerciciosHechos ?? 0} / {k.ejerciciosTotales ?? 0})
                            </p>
                        </article>
                    )}
                </section>

                {checks.Rendimiento && (
                    <article className="spark-wrap" style={{ marginTop: "12px" }}>
                        <p className="spark-label">Evolución del rendimiento</p>
                        {reporte.analisis_restringido
                            ? <p className="rep-muted">No comparte su análisis.</p>
                            : <Sparkline evolucion={reporte.evolucion} />}
                    </article>
                )}

                {reporte.tipo === "grupal" && (
                    <section style={{ marginTop: "16px" }}>
                        <p className="field-label">Comparativa por deportista</p>
                        {(reporte.deportistas || []).length === 0 ? (
                            <p className="rep-muted">No hay deportistas en este filtro.</p>
                        ) : (
                            <div className="rep-table-wrap">
                                <table className="rep-table">
                                    <thead>
                                        <tr>
                                            <th>Deportista</th>
                                            <th>Estado</th>
                                            {checks.Rendimiento && <th>Sesiones</th>}
                                            {checks.Rendimiento && <th>Promedio</th>}
                                            {checks.Asistencia && <th>Asistencia</th>}
                                            {checks.Ejercicios && <th>Ejercicios</th>}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {reporte.deportistas.map((d) => {
                                            const rest = Boolean(d.analisisRestringido);
                                            return (
                                                <tr key={d.id}>
                                                    <td>{`${d.nombre} ${d.apellido}`.trim()}</td>
                                                    <td>{fmtEstado(d.estado, rest)}</td>
                                                    {checks.Rendimiento && <td>{rest ? "No comparte" : fmtValor(d.sesiones)}</td>}
                                                    {checks.Rendimiento && <td>{rest ? "—" : fmtPct(d.promedio)}</td>}
                                                    {checks.Asistencia && <td>{fmtPct(d.asistencia)}</td>}
                                                    {checks.Ejercicios && <td>{fmtPct(d.cumplimiento, d.ejerciciosTotales)}</td>}
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>
                )}

                {reporte.tipo === "fechas" && (
                    <section style={{ marginTop: "16px" }}>
                        <p className="field-label">Evolución diaria ({(reporte.evolucion || []).length} días)</p>
                        <div className="rep-table-wrap rep-table-wrap--scroll">
                            <table className="rep-table">
                                <thead>
                                    <tr>
                                        <th>Día</th>
                                        {checks.Rendimiento && <th>Sesiones</th>}
                                        {checks.Rendimiento && <th>Promedio</th>}
                                        {checks.Asistencia && <th>Asistencia</th>}
                                        {checks.Ejercicios && <th>Ejercicios</th>}
                                    </tr>
                                </thead>
                                <tbody>
                                    {(reporte.evolucion || []).map((p) => (
                                        <tr key={p.desde}>
                                            <td>{fmtFecha(p.desde)}</td>
                                            {checks.Rendimiento && <td>{fmtValor(p.sesiones)}</td>}
                                            {checks.Rendimiento && <td>{fmtPct(p.promedio)}</td>}
                                            {checks.Asistencia && <td>{fmtPct(p.asistencia)}</td>}
                                            {checks.Ejercicios && <td>{fmtPct(p.cumplimiento, p.ejerciciosTotales)}</td>}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </section>
                )}

                {checks.Errores && (
                    <section style={{ marginTop: "16px" }}>
                        <p className="field-label">Errores frecuentes</p>
                        {reporte.analisis_restringido ? (
                            <p className="rep-muted">No comparte su análisis.</p>
                        ) : (reporte.erroresFrecuentes || []).length === 0 ? (
                            <p className="rep-muted">Sin errores registrados en el periodo.</p>
                        ) : (
                            <div className="rep-list">
                                {reporte.erroresFrecuentes.map((e, idx) => (
                                    <div key={`${e.nombre}-${idx}`} className="rep-list-item">
                                        <span>{limpiarErrorNombre(e.nombre)}</span>
                                        <span className="rep-muted">{e.severidad} · {e.sesiones} ses.</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>
                )}

                {checks.Recomendaciones && (
                    <section style={{ marginTop: "16px" }}>
                        <p className="field-label">Recomendaciones IA</p>
                        {reporte.analisis_restringido ? (
                            <p className="rep-muted">No comparte su análisis.</p>
                        ) : (reporte.recomendaciones || []).length === 0 ? (
                            <p className="rep-muted">Sin recomendaciones generadas en el periodo.</p>
                        ) : (
                            <div className="rep-list">
                                {reporte.recomendaciones.map((r, idx) => (
                                    <p key={idx} className="rep-list-item">
                                        <span><i className="fa-solid fa-circle-check" style={{ color: "var(--green)", marginRight: "8px" }}></i>{r.mensaje}</span>
                                    </p>
                                ))}
                            </div>
                        )}
                    </section>
                )}
            </article>
        </section>
    );
}
