"use client";

import "./Comparativas.css";
import { useEffect, useState } from "react";
import { FaArrowUp, FaArrowDown, FaMinus, FaLock, FaInfoCircle, FaStar, FaExclamationTriangle } from "react-icons/fa";
import { reporteDeportista } from "@/lib/reportes/comparativas";
import { NOMBRE_ESTADO, NOMBRE_TECNICA, fmtDia, fmtDiaAnio, fmtVal, iniciales, nombreCompleto } from "./comparativasUtil";

function Delta({ valor, sufijo = "" }) {
    if (valor == null) return null;
    if (valor === 0) return <span className="cmp-delta cmp-delta--0"><FaMinus /> igual</span>;
    const sube = valor > 0;
    return (
        <span className={`cmp-delta ${sube ? "cmp-delta--up" : "cmp-delta--down"}`}>
            {sube ? <FaArrowUp /> : <FaArrowDown />} {sube ? "+" : ""}{valor}{sufijo}
        </span>
    );
}

function Kpi({ titulo, valor, unidad, delta, deltaSufijo, sub, color }) {
    return (
        <article className="cmp-kpi" style={{ "--kpi": color }}>
            <p className="cmp-kpi-val">{fmtVal(valor, unidad)}</p>
            <p className="cmp-kpi-key">{titulo}</p>
            <div className="cmp-kpi-pie">
                <Delta valor={delta} sufijo={deltaSufijo} />
                {sub && <span className="cmp-muted">{sub}</span>}
            </div>
        </article>
    );
}

function Barra({ valor, meta, color = "var(--cmp-acc)" }) {
    const pct = valor == null ? 0 : Math.max(0, Math.min(100, (valor / (meta || 100)) * 100));
    return (
        <div className="cmp-barra">
            <span style={{ width: `${pct}%`, background: color }} />
        </div>
    );
}

function Linea({ evolucion }) {
    const pts = (evolucion || []).map((p, i) => ({ ...p, i })).filter((p) => p.promedio != null);
    if (pts.length === 0) return <p className="cmp-muted">Sin sesiones de rendimiento en este rango.</p>;
    if (pts.length === 1) return <p className="cmp-muted">Un solo punto ({fmtDia(pts[0].hasta)}): <b>{pts[0].promedio}</b></p>;
    const w = 520, h = 90, pad = 8, n = pts.length;
    const vals = pts.map((p) => p.promedio);
    const min = Math.min(...vals), max = Math.max(...vals);
    const x = (k) => pad + (k * (w - pad * 2)) / Math.max(1, n - 1);  // solo días con sesiones, parejos
    const y = (v) => h - pad - ((v - min) / (max - min || 1)) * (h - pad * 2);
    const d = pts.map((p, k) => `${k === 0 ? "M" : "L"}${x(k)},${y(p.promedio)}`).join(" ");
    return (
        <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="cmp-linea">
            <defs>
                <linearGradient id="cmpGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#8b5cf6" stopOpacity=".35" />
                    <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0" />
                </linearGradient>
            </defs>
            <path d={`${d} L${x(n - 1)},${h} L${x(0)},${h} Z`} fill="url(#cmpGrad)" />
            <path d={d} fill="none" stroke="#8b5cf6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            {pts.length <= 40 && pts.map((p, k) => <circle key={p.i} cx={x(k)} cy={y(p.promedio)} r="2.8" fill="#c4b5fd" />)}
        </svg>
    );
}

function Competencia({ comp }) {
    const r = comp.resumen;
    const con = comp.partidos.filter((p) => p.cifras);
    const maxPts = Math.max(1, ...con.map((p) => p.cifras.puntosTotales));
    if (r.jugados === 0) return <p className="cmp-muted">Sin partidos en este rango.</p>;
    return (
        <>
            <div className="cmp-mini-grid">
                <div className="cmp-mini"><b>{r.partidosConCifras}</b><span>partidos con cifras</span></div>
                <div className="cmp-mini"><b>{fmtVal(r.porcentajeVictorias, "%")}</b><span>victorias ({r.ganados}-{r.perdidos})</span></div>
                <div className="cmp-mini"><b>{fmtVal(r.promedios?.puntosPorPartido)}</b><span>puntos por partido</span></div>
                <div className="cmp-mini"><b>{fmtVal(r.promedios?.bloqueosPorPartido)}</b><span>bloqueos por partido</span></div>
            </div>

            {r.cifras && (
                <div className="cmp-efec">
                    {[["Ataque", r.cifras.efectividadAtaque], ["Saque", r.cifras.efectividadSaque], ["Recepción", r.cifras.efectividadRecepcion]].map(([t, v]) => (
                        <div key={t} className="cmp-efec-fila">
                            <span>Efectividad de {t.toLowerCase()}</span>
                            <Barra valor={v} meta={100} />
                            <b>{fmtVal(v, "%")}</b>
                        </div>
                    ))}
                </div>
            )}

            {con.length > 0 && (
                <>
                    <p className="cmp-sub">Puntos por partido</p>
                    <div className="cmp-columnas">
                        {con.map((p) => (
                            <div key={p.id} className="cmp-col" title={`vs ${p.rival} · ${p.setsGanados}-${p.setsPerdidos}`}>
                                <span className="cmp-col-n">{p.cifras.puntosTotales}</span>
                                <span className={`cmp-col-bar ${p.resultado === "victoria" ? "ok" : "no"}`} style={{ height: `${Math.max(6, (p.cifras.puntosTotales / maxPts) * 100)}%` }} />
                                <span className="cmp-col-t">{fmtDia(p.fecha)}</span>
                            </div>
                        ))}
                    </div>
                    <p className="cmp-leyenda"><i className="ok" /> Victoria <i className="no" /> Derrota</p>
                </>
            )}

            <div className="cmp-tabla-wrap">
                <table className="cmp-tabla">
                    <thead><tr><th>Fecha</th><th>Rival</th><th>Sets</th><th>Puntos</th><th>Ataque</th><th>Errores</th></tr></thead>
                    <tbody>
                        {[...comp.partidos].reverse().map((p) => (
                            <tr key={p.id}>
                                <td>{fmtDia(p.fecha)}</td>
                                <td>{p.rival}</td>
                                <td><span className={`cmp-pill ${p.resultado === "victoria" ? "ok" : "no"}`}>{p.setsGanados}-{p.setsPerdidos}</span></td>
                                <td>{fmtVal(p.cifras?.puntosTotales)}</td>
                                <td>{fmtVal(p.cifras?.efectividadAtaque, "%")}</td>
                                <td>{fmtVal(p.cifras?.erroresNoForzados)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            {comp.partidos.some((p) => p.observacion) && (
                <ul className="cmp-obs">
                    {[...comp.partidos].reverse().filter((p) => p.observacion).slice(0, 4).map((p) => (
                        <li key={p.id}><b>{fmtDia(p.fecha)} · vs {p.rival}:</b> {p.observacion}</li>
                    ))}
                </ul>
            )}
        </>
    );
}

export default function DetalleDeportista({ atletaId, desde, hasta }) {
    const [est, setEst] = useState({ cargando: true, error: "", datos: null });

    useEffect(() => {
        let cancelado = false;
        setEst({ cargando: true, error: "", datos: null });
        reporteDeportista({ atletaId, desde, hasta }).then((r) => {
            if (cancelado) return;
            if (!r.ok) setEst({ cargando: false, error: r.data?.detail || "No se pudo cargar el reporte completo.", datos: null });
            else setEst({ cargando: false, error: "", datos: r.data });
        });
        return () => { cancelado = true; };
    }, [atletaId, desde, hasta]);

    if (est.cargando) return <section className="cmp cmp-estado">Cargando reporte completo del deportista…</section>;
    if (est.error) return <section className="cmp cmp-estado cmp-estado--err">{est.error}</section>;
    const j = est.datos;
    const res = j.resumen;
    const restr = j.analisisRestringido;
    const a = j.asistencia;
    const totalAsis = a.presentes + a.tardes + a.ausencias + a.justificadas;

    return (
        <section className="cmp cmp-detalle">
            <header className="cmp-portada">
                <span className="cmp-avatar">{iniciales(nombreCompleto(j.deportista))}</span>
                <div>
                    <p className="cmp-portada-nombre">{nombreCompleto(j.deportista)}</p>
                    <p className="cmp-muted">
                        {[j.deportista.posicion, j.deportista.nivel].filter(Boolean).join(" · ") || "Deportista"} · {fmtDiaAnio(j.periodo.desde)} – {fmtDiaAnio(j.periodo.hasta)}
                    </p>
                </div>
                <span className="cmp-portada-tag">Reporte completo</span>
            </header>

            {j.advertencias.map((t) => (
                <div role="note" key={t} className="cmp-aviso">{restr && t.includes("no comparte") ? <FaLock /> : <FaInfoCircle />}<span>{t}</span></div>
            ))}

            <div className="cmp-kpis">
                <Kpi titulo="Puntuación media (IA)" valor={res.puntuacionMedia} delta={res.puntuacionDelta} sub={res.sesiones != null ? `${res.sesiones} sesiones` : null} color="#8b5cf6" />
                <Kpi titulo="Cumplimiento de rutinas" valor={res.cumplimiento} unidad="%" delta={res.cumplimientoDelta} deltaSufijo=" pts" color="#3b82f6" />
                <Kpi titulo="Asistencia" valor={res.asistencia} unidad="%" delta={res.asistenciaDelta} deltaSufijo=" pts" sub={`${a.eventosConLista} eventos`} color="#10b981" />
                <Kpi titulo="Puntos por partido" valor={res.puntosPorPartido} sub={`${res.partidos} partidos`} color="#f59e0b" />
            </div>

            <div className="cmp-dos">
                <article className="cmp-card cmp-card--ok">
                    <p className="cmp-card-t"><FaStar /> Fortalezas</p>
                    {j.fortalezas.length === 0
                        ? <p className="cmp-muted">Aún no hay datos suficientes para destacar fortalezas.</p>
                        : <ul className="cmp-lista">{j.fortalezas.map((f, i) => <li key={i}>{f.texto}</li>)}</ul>}
                </article>
                <article className="cmp-card cmp-card--no">
                    <p className="cmp-card-t"><FaExclamationTriangle /> Por mejorar</p>
                    {j.porMejorar.length === 0
                        ? <p className="cmp-muted">Nada que señalar con los datos actuales.</p>
                        : <ul className="cmp-lista">{j.porMejorar.map((f, i) => <li key={i}>{f.texto}</li>)}</ul>}
                </article>
            </div>

            <article className="cmp-card">
                <p className="cmp-card-t">Evolución de la puntuación</p>
                {restr ? <p className="cmp-muted">No comparte su análisis de IA.</p> : <Linea evolucion={j.evolucion} />}
                {!restr && (
                    <div className="cmp-tecnicas">
                        {j.porTecnica.filter((t) => t.sesiones).map((t) => (
                            <div key={t.tecnica} className="cmp-tec">
                                <span>{NOMBRE_TECNICA[t.tecnica] || t.tecnica}</span>
                                <Barra valor={t.promedio} meta={100} color="#8b5cf6" />
                                <b>{fmtVal(t.promedio)}</b>
                                <Delta valor={t.delta} />
                            </div>
                        ))}
                    </div>
                )}
                {!restr && j.recomendaciones.length > 0 && (
                    <ul className="cmp-lista cmp-lista--rec">{j.recomendaciones.map((r, i) => <li key={i}>{r.mensaje}</li>)}</ul>
                )}
            </article>

            <article className="cmp-card">
                <p className="cmp-card-t">Competencia</p>
                <Competencia comp={j.competencia} />
            </article>

            <div className="cmp-dos">
                <article className="cmp-card">
                    <p className="cmp-card-t">Asistencia</p>
                    {totalAsis === 0 ? <p className="cmp-muted">Sin eventos con lista en este rango.</p> : (
                        <>
                            <div className="cmp-apilada">
                                {[["presentes", "#10b981"], ["tardes", "#f59e0b"], ["ausencias", "#ef4444"], ["justificadas", "#64748b"]].map(([k, c]) =>
                                    a[k] > 0 ? <span key={k} style={{ flex: a[k], background: c }} title={`${k}: ${a[k]}`} /> : null)}
                            </div>
                            <p className="cmp-leyenda">
                                <i style={{ background: "#10b981" }} /> {a.presentes} presentes <i style={{ background: "#f59e0b" }} /> {a.tardes} tarde <i style={{ background: "#ef4444" }} /> {a.ausencias} ausencias <i style={{ background: "#64748b" }} /> {a.justificadas} justificadas
                            </p>
                            <ul className="cmp-eventos">
                                {a.eventos.slice(0, 6).map((e) => (
                                    <li key={e.eventoId}>
                                        <span className={`cmp-est cmp-est--${e.estado}`}>{NOMBRE_ESTADO[e.estado] || e.estado}</span>
                                        <span>{e.titulo} <small className="cmp-muted">· {fmtDia(e.fecha)}</small></span>
                                        {e.observacion && <em>{e.observacion}</em>}
                                    </li>
                                ))}
                            </ul>
                        </>
                    )}
                </article>

                <article className="cmp-card">
                    <p className="cmp-card-t">Rutinas y nivel</p>
                    <p className="cmp-nivel">
                        <b>{j.rutinas.nivel.actual || "—"}</b>
                        {j.rutinas.nivel.siguiente && <span className="cmp-muted"> → {j.rutinas.nivel.siguiente}</span>}
                        {j.rutinas.nivel.sugerencia === "subir" && <span className="cmp-pill ok">Listo para subir</span>}
                    </p>
                    {j.rutinas.nivel.criterios.map((c) => (
                        <div key={c.clave} className="cmp-criterio">
                            <span>{c.titulo}</span>
                            <Barra valor={c.valor} meta={c.meta} color={c.cumple ? "#10b981" : "#f59e0b"} />
                            <b>{fmtVal(c.valor, c.unidad === "%" ? "%" : "")}<small className="cmp-muted"> / {c.meta}{c.unidad}</small></b>
                        </div>
                    ))}
                    {j.rutinas.lista.length === 0 ? <p className="cmp-muted">Sin rutinas asignadas en este rango.</p> : (
                        <ul className="cmp-eventos">
                            {j.rutinas.lista.slice(0, 5).map((r) => (
                                <li key={r.id}>
                                    <span className={`cmp-est cmp-est--${r.completada ? "presente" : "tarde"}`}>{r.ejerciciosHechos}/{r.ejerciciosTotales}</span>
                                    <span>{r.nombre} <small className="cmp-muted">· {fmtDia(r.fecha)}</small></span>
                                    {r.calificacion != null && <em>Calificación {r.calificacion}/5{r.comentario ? ` — ${r.comentario}` : ""}</em>}
                                </li>
                            ))}
                        </ul>
                    )}
                </article>
            </div>
        </section>
    );
}
