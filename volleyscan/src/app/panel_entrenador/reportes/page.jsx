"use client";

import "./Reportes.css";
import { useEffect, useState } from "react";
import { listarDeportistas } from "@/lib/vinculos/api";
import { listarEquipos } from "@/lib/equipos/api";
import { obtenerReporteEntrenador } from "@/lib/reportes/api";
import VistaPrevia from "./VistaPrevia";
import DetalleDeportista from "./DetalleDeportista";
import Comparar from "./Comparar";
import { isoLocal } from "./comparativasUtil";
import { exportarCSV, exportarJSON, exportarPDF, fmtFecha } from "./exportar";
import { FaCheck } from "react-icons/fa";
import {
    FaArrowLeft,
    FaChevronRight,
    FaCircleCheck,
    FaDownload,
    FaEye,
    FaFileCode,
    FaFileCsv,
    FaFileExport,
    FaFilePdf,
    FaRotateLeft,
} from "react-icons/fa6";

const TIPOS = [
    { id: "individual", label: "Individual" },
    { id: "grupal", label: "Grupal" },
    { id: "fechas", label: "Por fechas" },
];

const CHECKS_BASE = {
    Rendimiento: true,
    Asistencia: true,
    Ejercicios: true,
    Errores: true,
    Recomendaciones: true,
};

// Fecha local (toISOString daba el día siguiente en la noche de Colombia)
const isoHoy = isoLocal;

export default function Reportes() {
    const [vista, setVista] = useState("reportes"); // "reportes" | "comparar"
    const [step, setStep] = useState(1);
    const [tipo, setTipo] = useState("individual");
    const [deportistas, setDeportistas] = useState([]);
    const [equipos, setEquipos] = useState([]);
    const [cargandoLista, setCargandoLista] = useState(true);
    const [errorLista, setErrorLista] = useState("");

    const [atletaId, setAtletaId] = useState("");
    const [equipoId, setEquipoId] = useState("");
    const [desde, setDesde] = useState(() => isoHoy(-29));
    const [hasta, setHasta] = useState(() => isoHoy(0));
    const [checks, setChecks] = useState(CHECKS_BASE);

    const [reporte, setReporte] = useState(null);
    const [cargandoRep, setCargandoRep] = useState(false);
    const [errorRep, setErrorRep] = useState("");

    const [formato, setFormato] = useState("pdf");
    const [toast, setToast] = useState({ show: false, msg: "" });

    function showToast(msg) {
        setToast({ show: true, msg });
        setTimeout(() => setToast((t) => ({ ...t, show: false })), 3200);
    }

    useEffect(() => {
        let cancelado = false;
        async function cargarInicial() {
            setCargandoLista(true);
            setErrorLista("");
            const [resDep, resEq] = await Promise.all([listarDeportistas(), listarEquipos()]);
            if (cancelado) return;
            if (!resDep.ok) {
                setErrorLista(resDep.data?.detail || "No se pudieron cargar tus deportistas.");
                setCargandoLista(false);
                return;
            }
            const lista = Array.isArray(resDep.data) ? resDep.data : [];
            setDeportistas(lista);
            if (lista.length > 0) setAtletaId(String(lista[0].id));
            if (resEq.ok && Array.isArray(resEq.data)) setEquipos(resEq.data);
            setCargandoLista(false);
        }
        cargarInicial();
        return () => { cancelado = true; };
    }, []);

    async function cargarReporte() {
        setCargandoRep(true);
        setErrorRep("");
        const res = await obtenerReporteEntrenador({
            tipo,
            desde,
            hasta,
            atletaId: tipo === "individual" ? Number(atletaId) : null,
            equipoId: tipo !== "individual" && equipoId ? Number(equipoId) : null,
        });
        setCargandoRep(false);
        if (!res.ok) {
            setReporte(null);
            setErrorRep(res.data?.detail || "No se pudo generar el reporte.");
            return;
        }
        setReporte(res.data);
    }

    function validarFiltros() {
        if (!desde || !hasta) { showToast("Selecciona el rango de fechas"); return false; }
        if (desde > hasta) { showToast("La fecha inicio debe ser menor o igual al fin"); return false; }
        const diff = Math.floor((new Date(`${hasta}T00:00:00`) - new Date(`${desde}T00:00:00`)) / 86400000) + 1;
        if (diff > 366) { showToast("El rango máximo permitido es de 366 días"); return false; }
        if (tipo === "individual" && !atletaId) { showToast("Selecciona un deportista"); return false; }
        return true;
    }

    function goStep(n) {
        if (n > 1 && !validarFiltros()) return;
        setStep(n);
        if (n === 2) cargarReporte();
    }

    function reset() {
        setTipo("individual");
        setAtletaId(deportistas[0] ? String(deportistas[0].id) : "");
        setEquipoId("");
        setDesde(isoHoy(-29));
        setHasta(isoHoy(0));
        setChecks(CHECKS_BASE);
        setReporte(null);
        showToast("Filtros restablecidos");
    }

    function doExport() {
        if (!reporte) return;
        if (formato === "csv") exportarCSV(reporte, checks);
        else if (formato === "json") exportarJSON(reporte, checks);
        else exportarPDF();
        showToast("Exportación iniciada");
    }

    const depSeleccionado = deportistas.find((d) => String(d.id) === String(atletaId));

    return (
        <main className="rep-main">
            <h2 className="page-title no-print">Reportes</h2>

            <nav className="cmp-tabs no-print" role="tablist">
                <button
                    type="button"
                    role="tab"
                    aria-selected={vista === "reportes"}
                    className={vista === "reportes" ? "on" : ""}
                    onClick={() => setVista("reportes")}
                >
                    Generar reporte
                </button>
                <button
                    type="button"
                    role="tab"
                    aria-selected={vista === "comparar"}
                    className={vista === "comparar" ? "on" : ""}
                    onClick={() => setVista("comparar")}
                >
                    Comparar
                </button>
            </nav>

            {vista === "comparar" && <Comparar showToast={showToast} />}

            {vista === "reportes" && (
                <section className="stepper no-print">
                    {[["1", "Filtros"], ["2", "Vista previa"], ["3", "Exportar"]].map(([n, label], i) => (
                        <div key={n} style={{ display: "contents" }}>
                            <article
                                className={`step ${step === i + 1 ? "active" : step > i + 1 ? "done" : ""}`}
                                onClick={() => goStep(i + 1)}
                                style={{ cursor: "pointer" }}
                            >
                                <span className="step-num">{n}</span>
                                <p className="step-label">{label}</p>
                            </article>
                            {i < 2 && <span className="step-arrow"><FaChevronRight /></span>}
                        </div>
                    ))}
                </section>
            )}

            {vista === "reportes" && (cargandoLista ? (
                <section className="panel rep-state">Cargando deportistas...</section>
            ) : errorLista ? (
                <section className="panel rep-state rep-state--err">{errorLista}</section>
            ) : deportistas.length === 0 ? (
                <section className="panel rep-state">
                    No tienes deportistas vinculados aún. Cuando aceptes solicitudes, podrás generar sus reportes aquí.
                </section>
            ) : (
                <>
                    {step === 1 && (
                        <section id="viewStep1" className="no-print">
                            <section className="two-col">
                                <article className="panel">
                                    <p className="field-label">Tipo de reporte</p>
                                    <section className="radio-group">
                                        {TIPOS.map((t) => (
                                            <label key={t.id} className="radio-opt">
                                                <input type="radio" name="tipo" value={t.id} checked={tipo === t.id} onChange={() => setTipo(t.id)} />
                                                <span className="radio-circle"></span>
                                                <span className="radio-text">{t.label}</span>
                                            </label>
                                        ))}
                                    </section>

                                    {tipo === "individual" ? (
                                        <>
                                            <p className="field-label">Deportista</p>
                                            <select className="styled-sel" value={atletaId} onChange={(e) => setAtletaId(e.target.value)}>
                                                {deportistas.map((d) => (
                                                    <option key={d.id} value={d.id}>{`${d.nombre} ${d.apellido}`.trim()}</option>
                                                ))}
                                            </select>
                                        </>
                                    ) : (
                                        <>
                                            <p className="field-label">Equipo (opcional)</p>
                                            <select className="styled-sel" value={equipoId} onChange={(e) => setEquipoId(e.target.value)}>
                                                <option value="">Todos mis deportistas</option>
                                                {equipos.map((eq) => (
                                                    <option key={eq.id} value={eq.id}>{eq.nombre}</option>
                                                ))}
                                            </select>
                                        </>
                                    )}

                                    <p className="field-label">Rango de fechas (máx. 366 días)</p>
                                    <section className="date-wrap">
                                        <input className="date-inp" type="date" value={desde} onChange={(e) => setDesde(e.target.value)} />
                                        <input className="date-inp" type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} />
                                    </section>

                                    <p className="field-label">Incluir secciones</p>
                                    <section className="check-group">
                                        {Object.keys(checks).map((k) => (
                                            <label key={k} className="check-opt">
                                                <input type="checkbox" checked={checks[k]} onChange={(e) => setChecks((c) => ({ ...c, [k]: e.target.checked }))} />
                                                <span className="check-box"><FaCheck className="fa-solid" /></span>
                                                <span className="check-text">{k}</span>
                                            </label>
                                        ))}
                                    </section>
                                </article>

                                <article className="preview-card">
                                    <p className="preview-title">Resumen de configuración</p>
                                    <p className="preview-sub">
                                        {TIPOS.find((t) => t.id === tipo)?.label} ·{" "}
                                        {tipo === "individual" && depSeleccionado
                                            ? `${depSeleccionado.nombre} ${depSeleccionado.apellido}`.trim()
                                            : equipoId
                                                ? equipos.find((e) => String(e.id) === String(equipoId))?.nombre || "Equipo"
                                                : "Todos tus deportistas"}
                                    </p>
                                    <p className="preview-date">{fmtFecha(desde)} – {fmtFecha(hasta)}</p>
                                    <p className="rep-muted">
                                        Al pasar a <b>Vista previa</b> se consultarán los datos reales respetando la privacidad de cada deportista.
                                    </p>
                                </article>
                            </section>

                            <section className="step-btns">
                                <button className="btn-sec" onClick={reset}><FaRotateLeft /> Restablecer</button>
                                <button className="btn-pri" onClick={() => goStep(2)}><FaEye /> Vista previa</button>
                            </section>
                        </section>
                    )}

                    {step === 2 && (
                        <section>
                            <VistaPrevia
                                reporte={reporte}
                                checks={checks}
                                cargando={cargandoRep}
                                error={errorRep}
                                onReintentar={cargarReporte}
                            />
                            {tipo === "individual" && reporte && !cargandoRep && atletaId && (
                                <DetalleDeportista atletaId={Number(atletaId)} desde={desde} hasta={hasta} />
                            )}
                            <section className="step-btns no-print">
                                <button className="btn-sec" onClick={() => goStep(1)}><FaArrowLeft /> Volver</button>
                                <button className="btn-pri" disabled={!reporte || cargandoRep} onClick={() => goStep(3)}>
                                    <FaFileExport /> Exportar
                                </button>
                            </section>
                        </section>
                    )}

                    {step === 3 && (
                        <section>
                            <article className="panel no-print" style={{ marginBottom: "16px" }}>
                                <p style={{ fontSize: "15px", fontWeight: "700", marginBottom: "6px" }}>Selecciona el formato de exportación</p>
                                <p style={{ fontSize: "12.5px", color: "var(--t2)", marginBottom: "18px" }}>
                                    {TIPOS.find((t) => t.id === tipo)?.label} · {fmtFecha(desde)} – {fmtFecha(hasta)}
                                </p>
                                <section className="export-opts">
                                    {[
                                        { fmt: "pdf", Icon: FaFilePdf, color: "#f87171", label: "PDF", sub: "Imprimir / Guardar PDF (A4)" },
                                        { fmt: "csv", Icon: FaFileCsv, color: "#22d3a5", label: "CSV", sub: "Excel (UTF-8, ;)" },
                                        { fmt: "json", Icon: FaFileCode, color: "#60a5fa", label: "JSON", sub: "Datos limpios" },
                                    ].map(({ Icon, ...o }) => (
                                        <article key={o.fmt} className={`export-opt ${formato === o.fmt ? "selected" : ""}`} onClick={() => setFormato(o.fmt)}>
                                            <Icon style={{ color: o.color }} />
                                            <p>{o.label}</p>
                                            <small>{o.sub}</small>
                                        </article>
                                    ))}
                                </section>
                            </article>

                            {/* Vista imprimible oculta en pantalla durante paso 3, visible al imprimir PDF */}
                            <div className="print-only">
                                <VistaPrevia reporte={reporte} checks={checks} cargando={false} error="" onReintentar={cargarReporte} />
                                {tipo === "individual" && reporte && atletaId && (
                                    <DetalleDeportista atletaId={Number(atletaId)} desde={desde} hasta={hasta} />
                                )}
                            </div>

                            <section className="step-btns no-print">
                                <button className="btn-sec" onClick={() => goStep(2)}><FaArrowLeft /> Volver</button>
                                <button className="btn-green" disabled={!reporte} onClick={doExport}>
                                    <FaDownload /> Exportar ahora
                                </button>
                            </section>
                        </section>
                    )}
                </>
            ))}

            <aside className={`toast no-print ${toast.show ? "show" : ""}`}>
                <FaCircleCheck id="toastIcon" />
                <span>{toast.msg}</span>
            </aside>
        </main>
    );
}
