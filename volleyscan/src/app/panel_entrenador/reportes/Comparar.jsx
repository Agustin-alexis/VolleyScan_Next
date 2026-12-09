"use client";

import "./Comparativas.css";
import { useEffect, useMemo, useState } from "react";
import { FaArrowUp, FaArrowDown, FaMinus, FaInfoCircle, FaPrint, FaCheck, FaTrophy } from "react-icons/fa";
import { FaCodeCompare, FaFileCsv } from "react-icons/fa6";
import { listarDeportistas } from "@/lib/vinculos/api";
import { listarEquipos } from "@/lib/equipos/api";
import { listarPartidos } from "@/lib/partidos/api";
import { compararReportes, LIMITES } from "@/lib/reportes/comparativas";
import { COLORES, diasEntre, fmtDia, fmtDiaAnio, fmtVal, iniciales, isoLocal, nombreCompleto, sumarDias } from "./comparativasUtil";
import { exportarComparativaCSV } from "./exportar";

const MODOS = [
    { id: "deportistas", label: "Deportistas", ayuda: `Elige de 2 a ${LIMITES.deportistas} deportistas.` },
    { id: "equipos", label: "Equipos", ayuda: `Elige de 2 a ${LIMITES.equipos} equipos.` },
    { id: "partidos", label: "Partidos", ayuda: `Compara de 2 a ${LIMITES.partidos} partidos.` },
    { id: "periodos", label: "Periodos", ayuda: "Compara el mismo deportista o equipo en dos rangos de fechas." },
];

function Chips({ opciones, sel, max, onToggle }) {
    return (
        <div className="cmp-chips">
            {opciones.map((o) => {
                const on = sel.includes(o.id);
                const bloqueado = !on && sel.length >= max;
                return (
                    <button key={o.id} type="button" disabled={bloqueado} className={`cmp-chip ${on ? "on" : ""}`} onClick={() => onToggle(o.id)}>
                        {on && <FaCheck />} {o.label}
                    </button>
                );
            })}
        </div>
    );
}

function Rango({ desde, hasta, onDesde, onHasta, titulo }) {
    return (
        <div>
            <p className="field-label">{titulo}</p>
            <section className="date-wrap">
                <input className="date-inp" type="date" value={desde} onChange={(e) => onDesde(e.target.value)} />
                <input className="date-inp" type="date" value={hasta} onChange={(e) => onHasta(e.target.value)} />
            </section>
        </div>
    );
}

function Diferencia({ fila }) {
    const d = fila.diferencia;
    if (d == null) return <span className="cmp-muted">—</span>;
    if (d === 0) return <span className="cmp-delta cmp-delta--0"><FaMinus /> igual</span>;
    const mejora = fila.menorEsMejor ? d < 0 : d > 0;
    return (
        <span className={`cmp-delta ${mejora ? "cmp-delta--up" : "cmp-delta--down"}`}>
            {d > 0 ? <FaArrowUp /> : <FaArrowDown />} {d > 0 ? "+" : ""}{String(d).replace(".", ",")}{fila.unidad === "%" ? " pts" : ""}
        </span>
    );
}

function subtitulo(tipo, it) {
    if (tipo === "deportistas") return [it.posicion, it.nivel].filter(Boolean).join(" · ") || "Deportista";
    if (tipo === "equipos") return [it.categoria, it.temporada].filter(Boolean).join(" · ") || "Equipo";
    if (tipo === "partidos") return `${fmtDia(it.fecha)} · ${it.setsGanados}-${it.setsPerdidos} · ${it.equipo}`;
    return `${fmtDia(it.desde)} → ${fmtDia(it.hasta)}`;
}

function titulo(tipo, it) {
    return tipo === "deportistas" ? nombreCompleto(it) : it.nombre;
}

function Resultado({ datos }) {
    const filasConDato = datos.tabla.filter((f) => f.valores.some((v) => v.valor != null));
    const [clave, setClave] = useState(() => (filasConDato[0] || datos.tabla[0]).clave);
    const fila = datos.tabla.find((f) => f.clave === clave) || datos.tabla[0];
    const max = Math.max(1, ...fila.valores.map((v) => v.valor ?? 0));
    const color = (i) => COLORES[i % COLORES.length];
    const dos = datos.items.length === 2;

    return (
        <section className="cmp-resultado rep-printable">
            <header className="cmp-res-cab">
                <div>
                    <p className="cmp-portada-nombre">Comparativa de {MODOS.find((m) => m.id === datos.tipo)?.label.toLowerCase()}</p>
                    <p className="cmp-muted">
                        {datos.tipo === "periodos"
                            ? `${fmtDiaAnio(datos.periodo.anteriorDesde)} – ${fmtDiaAnio(datos.periodo.anteriorHasta)} frente a ${fmtDiaAnio(datos.periodo.desde)} – ${fmtDiaAnio(datos.periodo.hasta)}`
                            : `${fmtDiaAnio(datos.periodo.desde)} – ${fmtDiaAnio(datos.periodo.hasta)}`}
                    </p>
                </div>
                <div className="no-print" style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    <button type="button" className="btn-sec" onClick={() => exportarComparativaCSV(datos)}><FaFileCsv /> Exportar Excel (CSV)</button>
                    <button type="button" className="btn-sec" onClick={() => window.print()}><FaPrint /> Imprimir / PDF</button>
                </div>
            </header>

            {datos.advertencias.map((t) => (
                <div role="note" key={t} className="cmp-aviso"><FaInfoCircle /><span>{t}</span></div>
            ))}

            <article className="cmp-card">
                <div className="cmp-grafica-cab">
                    <p className="cmp-card-t">Gráfica</p>
                    <select className="styled-sel cmp-sel-metrica no-print" value={fila.clave} onChange={(e) => setClave(e.target.value)}>
                        {datos.tabla.map((f) => <option key={f.clave} value={f.clave}>{f.titulo}</option>)}
                    </select>
                </div>
                <p className="cmp-muted cmp-mb">{fila.titulo}{fila.menorEsMejor ? " · menos es mejor" : ""}</p>
                <div className="cmp-hbars">
                    {datos.items.map((it, i) => {
                        const v = fila.valores[i].valor;
                        const mejor = fila.mejores.includes(it.id);
                        return (
                            <div key={it.id} className="cmp-hbar">
                                <span className="cmp-hbar-n"><i style={{ background: color(i) }} />{titulo(datos.tipo, it)}</span>
                                <div className="cmp-hbar-pista">
                                    {v != null && <span className={mejor ? "mejor" : ""} style={{ width: `${Math.max(2, (v / max) * 100)}%`, background: color(i) }} />}
                                </div>
                                <b className={mejor ? "mejor" : ""}>{v == null ? "sin dato" : fmtVal(v, fila.unidad)}{mejor && <FaTrophy />}</b>
                            </div>
                        );
                    })}
                </div>
            </article>

            <article className="cmp-card">
                <p className="cmp-card-t">Tabla comparativa</p>
                <div className="cmp-tabla-wrap">
                    <table className="cmp-tabla cmp-tabla--comp">
                        <thead>
                            <tr>
                                <th>Métrica</th>
                                {datos.items.map((it, i) => (
                                    <th key={it.id}>
                                        <span className="cmp-th">
                                            <span className="cmp-avatar cmp-avatar--sm" style={{ background: color(i) }}>{iniciales(titulo(datos.tipo, it))}</span>
                                            <span><b>{titulo(datos.tipo, it)}</b><small>{subtitulo(datos.tipo, it)}</small></span>
                                        </span>
                                    </th>
                                ))}
                                {dos && <th>Diferencia</th>}
                            </tr>
                        </thead>
                        <tbody>
                            {datos.tabla.map((f) => (
                                <tr key={f.clave}>
                                    <td className="cmp-metrica">{f.titulo}{f.menorEsMejor && <small> (menos es mejor)</small>}</td>
                                    {f.valores.map((v) => (
                                        <td key={v.id} className={f.mejores.includes(v.id) ? "mejor" : ""}>
                                            {fmtVal(v.valor, f.unidad)}{f.mejores.includes(v.id) && <FaTrophy />}
                                        </td>
                                    ))}
                                    {dos && <td><Diferencia fila={f} /></td>}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                <p className="cmp-leyenda"><FaTrophy /> marca al que va mejor en cada métrica. «—» significa que no hay dato (no es cero).</p>
            </article>

            {datos.tipo === "partidos" && (
                <article className="cmp-card">
                    <p className="cmp-card-t">Mejor jugador de cada partido</p>
                    <ul className="cmp-eventos">
                        {datos.items.map((it) => (
                            <li key={it.id}>
                                <span className={`cmp-pill ${it.resultado === "victoria" ? "ok" : "no"}`}>{it.setsGanados}-{it.setsPerdidos}</span>
                                <span>vs {it.rival} <small className="cmp-muted">· {fmtDia(it.fecha)}</small></span>
                                <em>{it.mejorJugador ? `${nombreCompleto(it.mejorJugador)} (${it.mejorJugador.puntos} pts)` : "Sin cifras de jugadores"}</em>
                            </li>
                        ))}
                    </ul>
                </article>
            )}
        </section>
    );
}

export default function Comparar({ showToast }) {
    const [modo, setModo] = useState("deportistas");
    const [deportistas, setDeportistas] = useState([]);
    const [equipos, setEquipos] = useState([]);
    const [partidos, setPartidos] = useState([]);
    const [cargandoListas, setCargandoListas] = useState(true);

    const [selDep, setSelDep] = useState([]);
    const [selEq, setSelEq] = useState([]);
    const [selPar, setSelPar] = useState([]);
    const [fuente, setFuente] = useState("ultimos");
    const [equipoUlt, setEquipoUlt] = useState("");
    const [ultimos, setUltimos] = useState(5);
    const [sujeto, setSujeto] = useState("todos");
    const [sujetoId, setSujetoId] = useState("");

    const [desde, setDesde] = useState(() => isoLocal(-29));
    const [hasta, setHasta] = useState(() => isoLocal(0));
    const [desde2, setDesde2] = useState(() => isoLocal(-59));
    const [hasta2, setHasta2] = useState(() => isoLocal(-30));

    const [cargando, setCargando] = useState(false);
    const [error, setError] = useState("");
    const [datos, setDatos] = useState(null);

    useEffect(() => {
        let cancelado = false;
        (async () => {
            const [d, e, p] = await Promise.all([listarDeportistas(), listarEquipos(), listarPartidos()]);
            if (cancelado) return;
            if (d.ok && Array.isArray(d.data)) setDeportistas(d.data);
            if (e.ok && Array.isArray(e.data)) setEquipos(e.data);
            if (p.ok && Array.isArray(p.data?.partidos)) setPartidos(p.data.partidos);
            setCargandoListas(false);
        })();
        return () => { cancelado = true; };
    }, []);

    const toggle = (set, max) => (id) =>
        set((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : cur.length >= max ? cur : [...cur, id]));

    const opcionesDep = useMemo(() => deportistas.map((d) => ({ id: d.id, label: nombreCompleto(d) })), [deportistas]);
    const opcionesEq = useMemo(() => equipos.map((e) => ({ id: e.id, label: e.nombre })), [equipos]);

    function cambiarModo(m) {
        setModo(m);
        setDatos(null);
        setError("");
    }

    function validar() {
        const rangoOk = (d, h, quien = "") => {
            if (!d || !h) { showToast?.(`Selecciona el rango de fechas${quien}`); return false; }
            if (d > h) { showToast?.(`La fecha inicio debe ser menor o igual al fin${quien}`); return false; }
            if (diasEntre(d, h) > 366) { showToast?.("El rango máximo permitido es de 366 días"); return false; }
            return true;
        };
        if (modo === "deportistas") {
            if (selDep.length < LIMITES.minimo) { showToast?.("Elige al menos 2 deportistas"); return false; }
            return rangoOk(desde, hasta);
        }
        if (modo === "equipos") {
            if (selEq.length < LIMITES.minimo) { showToast?.("Elige al menos 2 equipos"); return false; }
            return rangoOk(desde, hasta);
        }
        if (modo === "partidos") {
            if (fuente === "elegir" && selPar.length < LIMITES.minimo) { showToast?.("Elige al menos 2 partidos"); return false; }
            return true;
        }
        if (sujeto !== "todos" && !sujetoId) { showToast?.("Elige a quién comparar"); return false; }
        if (!rangoOk(desde, hasta, " actual") || !rangoOk(desde2, hasta2, " anterior")) return false;
        if (desde2 <= hasta && desde <= hasta2) { showToast?.("Los dos periodos no pueden solaparse"); return false; }
        return true;
    }

    async function generar() {
        if (!validar()) return;
        setCargando(true);
        setError("");
        let params = { tipo: modo };
        if (modo === "deportistas") params = { ...params, ids: selDep, desde, hasta };
        else if (modo === "equipos") params = { ...params, ids: selEq, desde, hasta };
        else if (modo === "partidos") {
            params = fuente === "elegir" ? { ...params, ids: selPar } : { ...params, equipoId: equipoUlt || null, ultimos };
        } else {
            params = {
                ...params, desde, hasta, desde2, hasta2,
                atletaId: sujeto === "deportista" ? sujetoId : null,
                equipoId: sujeto === "equipo" ? sujetoId : null,
            };
        }
        const res = await compararReportes(params);
        setCargando(false);
        if (!res.ok) {
            setDatos(null);
            setError(res.data?.detail || "No se pudo generar la comparativa.");
            return;
        }
        setDatos(res.data);
    }

    function periodoAnteriorAuto() {
        const n = diasEntre(desde, hasta);
        if (n < 1) return;
        setHasta2(sumarDias(desde, -1));
        setDesde2(sumarDias(desde, -n));
    }

    if (cargandoListas) return <section className="panel rep-state">Cargando…</section>;
    if (deportistas.length === 0 && equipos.length === 0) {
        return <section className="panel rep-state">Aún no tienes deportistas ni equipos para comparar.</section>;
    }

    const ayuda = MODOS.find((m) => m.id === modo).ayuda;

    return (
        <section className="cmp">
            <nav className="cmp-modos no-print" role="tablist">
                {MODOS.map((m) => (
                    <button key={m.id} type="button" role="tab" aria-selected={modo === m.id} className={modo === m.id ? "on" : ""} onClick={() => cambiarModo(m.id)}>
                        {m.label}
                    </button>
                ))}
            </nav>

            <article className="panel no-print cmp-config">
                <p className="cmp-muted cmp-mb">{ayuda}</p>

                {modo === "deportistas" && (
                    <>
                        <p className="field-label">Deportistas ({selDep.length}/{LIMITES.deportistas})</p>
                        {opcionesDep.length === 0 ? <p className="cmp-muted">No tienes deportistas vinculados.</p>
                            : <Chips opciones={opcionesDep} sel={selDep} max={LIMITES.deportistas} onToggle={toggle(setSelDep, LIMITES.deportistas)} />}
                        <Rango titulo="Rango de fechas (máx. 366 días)" desde={desde} hasta={hasta} onDesde={setDesde} onHasta={setHasta} />
                    </>
                )}

                {modo === "equipos" && (
                    <>
                        <p className="field-label">Equipos ({selEq.length}/{LIMITES.equipos})</p>
                        {opcionesEq.length === 0 ? <p className="cmp-muted">No tienes equipos.</p>
                            : <Chips opciones={opcionesEq} sel={selEq} max={LIMITES.equipos} onToggle={toggle(setSelEq, LIMITES.equipos)} />}
                        <Rango titulo="Rango de fechas (máx. 366 días)" desde={desde} hasta={hasta} onDesde={setDesde} onHasta={setHasta} />
                    </>
                )}

                {modo === "partidos" && (
                    <>
                        <div className="cmp-segmento">
                            <button type="button" className={fuente === "ultimos" ? "on" : ""} onClick={() => setFuente("ultimos")}>Últimos partidos</button>
                            <button type="button" className={fuente === "elegir" ? "on" : ""} onClick={() => setFuente("elegir")}>Elegir partidos</button>
                        </div>
                        {fuente === "ultimos" ? (
                            <div className="cmp-fila-2">
                                <div>
                                    <p className="field-label">Equipo</p>
                                    <select className="styled-sel" value={equipoUlt} onChange={(e) => setEquipoUlt(e.target.value)}>
                                        <option value="">Todos mis equipos</option>
                                        {equipos.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <p className="field-label">Cuántos</p>
                                    <select className="styled-sel" value={ultimos} onChange={(e) => setUltimos(Number(e.target.value))}>
                                        {[2, 3, 4, 5, 6, 7, 8].map((n) => <option key={n} value={n}>Últimos {n}</option>)}
                                    </select>
                                </div>
                            </div>
                        ) : partidos.length === 0 ? (
                            <p className="cmp-muted">Todavía no has registrado partidos.</p>
                        ) : (
                            <>
                                <p className="field-label">Partidos ({selPar.length}/{LIMITES.partidos})</p>
                                <ul className="cmp-partidos">
                                    {partidos.map((p) => {
                                        const on = selPar.includes(p.id);
                                        return (
                                            <li key={p.id}>
                                                <button type="button" disabled={!on && selPar.length >= LIMITES.partidos} className={on ? "on" : ""} onClick={() => toggle(setSelPar, LIMITES.partidos)(p.id)}>
                                                    <span className="cmp-check">{on && <FaCheck />}</span>
                                                    <span className="cmp-par-t"><b>vs {p.rival}</b><small>{fmtDia(p.fecha)} · {p.equipo}</small></span>
                                                    <span className={`cmp-pill ${p.resultado === "victoria" ? "ok" : "no"}`}>{p.setsGanados}-{p.setsPerdidos}</span>
                                                </button>
                                            </li>
                                        );
                                    })}
                                </ul>
                            </>
                        )}
                    </>
                )}

                {modo === "periodos" && (
                    <>
                        <div className="cmp-fila-2">
                            <div>
                                <p className="field-label">Comparar</p>
                                <select className="styled-sel" value={sujeto} onChange={(e) => { setSujeto(e.target.value); setSujetoId(""); }}>
                                    <option value="todos">Todos mis deportistas</option>
                                    <option value="deportista">Un deportista</option>
                                    <option value="equipo">Un equipo</option>
                                </select>
                            </div>
                            {sujeto !== "todos" && (
                                <div>
                                    <p className="field-label">{sujeto === "deportista" ? "Deportista" : "Equipo"}</p>
                                    <select className="styled-sel" value={sujetoId} onChange={(e) => setSujetoId(e.target.value)}>
                                        <option value="">Elegir…</option>
                                        {(sujeto === "deportista" ? deportistas.map((d) => ({ id: d.id, nombre: nombreCompleto(d) })) : equipos).map((o) => <option key={o.id} value={o.id}>{o.nombre}</option>)}
                                    </select>
                                </div>
                            )}
                        </div>
                        <Rango titulo="Periodo actual" desde={desde} hasta={hasta} onDesde={setDesde} onHasta={setHasta} />
                        <Rango titulo="Periodo anterior (con el que se compara)" desde={desde2} hasta={hasta2} onDesde={setDesde2} onHasta={setHasta2} />
                        <button type="button" className="btn-sec cmp-auto" onClick={periodoAnteriorAuto}>Usar el periodo inmediatamente anterior</button>
                    </>
                )}

                <section className="step-btns">
                    <button type="button" className="btn-pri" disabled={cargando} onClick={generar}>
                        <FaCodeCompare /> {cargando ? "Comparando…" : "Comparar"}
                    </button>
                </section>
            </article>

            {error && <section className="panel rep-state rep-state--err">{error}</section>}
            {datos && !error && <Resultado key={`${datos.tipo}-${datos.generado}`} datos={datos} />}
        </section>
    );
}
