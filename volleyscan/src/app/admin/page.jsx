"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError, getToken, actualizarUsuario, cerrarSesion as limpiarSesion, cerrarSesionCompleta } from "@/lib/api";
import ModalConfirmar from "./_components/ModalConfirmar";
import SolicitudesPendientes from "./_components/SolicitudesPendientes";
import Toast from "./_components/Toast";
import "./page.css";

function rolDe(yo) {
    const crudo = yo?.rol ?? yo?.role ?? yo?.user?.rol ?? yo?.usuario?.rol ?? "";
    return String(crudo).trim().toLowerCase();
}

const IconEye = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18"
        viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
        <circle cx="12" cy="12" r="3" />
    </svg>
);

const IconEyeOff = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18"
        viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
        <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
);

export default function AdminEntrenadoresPage() {
    const router = useRouter();
    const [autorizado, setAutorizado] = useState(false);
    const [adminInfo, setAdminInfo] = useState(null);

    // Lista de entrenadores
    const [entrenadores, setEntrenadores] = useState([]);
    const [cargandoLista, setCargandoLista] = useState(true);

    // Estados del formulario
    const [nombre, setNombre] = useState("");
    const [apellido, setApellido] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [mostrarPassword, setMostrarPassword] = useState(false);
    const [enviando, setEnviando] = useState(false);
    const [mensaje, setMensaje] = useState(null);
    const [errores, setErrores] = useState({});

    // Estado de acciones por fila, modal de eliminación/rechazo, solicitudes y toast
    const [accionesPorId, setAccionesPorId] = useState({});
    const [entrenadorAEliminar, setEntrenadorAEliminar] = useState(null);
    const [solicitudes, setSolicitudes] = useState([]);
    const [cargandoSolicitudes, setCargandoSolicitudes] = useState(true);
    const [accionesSolicitudPorId, setAccionesSolicitudPorId] = useState({});
    const [solicitudARechazar, setSolicitudARechazar] = useState(null);
    const [toast, setToast] = useState(null);
    const passwordInputRef = useRef(null);

    const mostrarToast = useCallback((tipo, texto) => {
        setToast({ id: Date.now(), tipo, texto });
    }, []);

    const cerrarToast = useCallback(() => {
        setToast(null);
    }, []);

    const cargarEntrenadores = useCallback(async () => {
        setCargandoLista(true);
        try {
            const lista = await api("/admin/entrenadores");
            setEntrenadores(lista);
        } catch {
            mostrarToast("error", "No se pudo cargar la lista de entrenadores.");
        } finally {
            setCargandoLista(false);
        }
    }, [mostrarToast]);

    const cargarSolicitudes = useCallback(async () => {
        setCargandoSolicitudes(true);
        try {
            const lista = await api("/admin/solicitudes");
            setSolicitudes(Array.isArray(lista) ? lista : []);
        } catch {
            mostrarToast("error", "No se pudieron cargar las solicitudes pendientes.");
        } finally {
            setCargandoSolicitudes(false);
        }
    }, [mostrarToast]);

    useEffect(() => {
        let cancelado = false;

        async function verificarAcceso() {
            if (!getToken()) {
                router.replace("/login");
                return;
            }
            try {
                const yo = await api("/auth/me");
                if (cancelado) return;

                actualizarUsuario(yo);
                const rol = rolDe(yo);

                if (rol !== "admin") {
                    if (rol === "entrenador" || rol === "coach") {
                        router.replace("/panel_entrenador");
                    } else if (rol === "atleta") {
                        router.replace("/usuario");
                    } else {
                        limpiarSesion();
                        router.replace("/login");
                    }
                    return;
                }
                setAdminInfo(yo);
                setAutorizado(true);
                cargarEntrenadores();
                cargarSolicitudes();
            } catch {
                if (cancelado) return;
                limpiarSesion();
                router.replace("/login");
            }
        }
        verificarAcceso();
        return () => {
            cancelado = true;
        };
    }, [router, cargarEntrenadores, cargarSolicitudes]);

    async function handleCrearEntrenador(e) {
        e.preventDefault();
        setErrores({});
        setMensaje(null);

        if (!nombre.trim() || !apellido.trim() || !email.trim() || !password) {
            setMensaje({ tipo: "error", texto: "Todos los campos son obligatorios." });
            return;
        }

        setEnviando(true);
        try {
            const res = await api("/admin/entrenadores", {
                method: "POST",
                body: {
                    nombre: nombre.trim(),
                    apellido: apellido.trim(),
                    email: email.trim(),
                    password,
                },
            });

            setMensaje({
                tipo: "exito",
                texto: `✓ Entrenador ${res.entrenador.nombre} registrado correctamente.`,
            });
            setNombre("");
            setApellido("");
            setEmail("");
            setPassword("");
            setMostrarPassword(false);
            setEntrenadores((prev) => [res.entrenador, ...prev]);
            cargarSolicitudes();
        } catch (err) {
            if (err instanceof ApiError && err.data) {
                setErrores(err.data);
                setMensaje({ tipo: "error", texto: "Revisa los errores en el formulario." });
            } else {
                setMensaje({ tipo: "error", texto: "Error de conexión con el servidor." });
            }
        } finally {
            setEnviando(false);
        }
    }

    // Activar o desactivar entrenador
    async function handleToggleActivo(ent) {
        if (accionesPorId[ent.id]) return;

        setAccionesPorId((prev) => ({ ...prev, [ent.id]: "toggle" }));
        try {
            const actualizado = await api(`/admin/entrenadores/${ent.id}`, {
                method: "PATCH",
            });
            setEntrenadores((prev) =>
                prev.map((item) => (item.id === ent.id ? actualizado : item))
            );
            const quedoActivo = actualizado.activo !== false;
            mostrarToast("exito", quedoActivo ? "Entrenador activado" : "Entrenador desactivado");
        } catch {
            mostrarToast("error", "No se pudo cambiar el estado del entrenador.");
        } finally {
            setAccionesPorId((prev) => {
                const next = { ...prev };
                delete next[ent.id];
                return next;
            });
        }
    }

    function handleUsarSolicitud(sol) {
        setNombre(sol.nombre || "");
        setApellido(sol.apellido || "");
        setEmail(sol.email || "");
        setErrores({});
        setMensaje(null);
        setTimeout(() => {
            passwordInputRef.current?.focus();
            passwordInputRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
        }, 0);
    }

    function handleRechazarSolicitud(sol) {
        if (accionesSolicitudPorId[sol.id]) return;
        setSolicitudARechazar(sol);
    }

    async function confirmarRechazarSolicitud() {
        const sol = solicitudARechazar;
        if (!sol || accionesSolicitudPorId[sol.id]) return;

        setAccionesSolicitudPorId((prev) => ({ ...prev, [sol.id]: true }));
        try {
            await api(`/admin/solicitudes/${sol.id}`, {
                method: "PATCH",
                body: { estado: "rechazada" },
            });
            setSolicitudes((prev) => prev.filter((item) => item.id !== sol.id));
            setSolicitudARechazar(null);
            mostrarToast("exito", `Solicitud de ${sol.nombre} rechazada.`);
        } catch (err) {
            const detalle = err instanceof ApiError && err.data?.detail
                ? err.data.detail
                : "No se pudo rechazar la solicitud.";
            setSolicitudARechazar(null);
            mostrarToast("error", detalle);
        } finally {
            setAccionesSolicitudPorId((prev) => {
                const next = { ...prev };
                delete next[sol.id];
                return next;
            });
        }
    }

    // Abre el modal de confirmación para eliminar entrenador
    function handleEliminar(ent) {
        if (accionesPorId[ent.id]) return;
        setEntrenadorAEliminar(ent);
    }

    // Confirmación de eliminación definitiva
    async function confirmarEliminar() {
        const ent = entrenadorAEliminar;
        if (!ent || accionesPorId[ent.id]) return;

        setAccionesPorId((prev) => ({ ...prev, [ent.id]: "delete" }));
        try {
            await api(`/admin/entrenadores/${ent.id}`, {
                method: "DELETE",
            });
            setEntrenadores((prev) => prev.filter((item) => item.id !== ent.id));
            setEntrenadorAEliminar(null);
            mostrarToast("exito", `Entrenador ${ent.nombre} eliminado.`);
        } catch (err) {
            const detalle = err instanceof ApiError && err.data?.detail
                ? err.data.detail
                : "No se pudo eliminar el entrenador.";
            setEntrenadorAEliminar(null);
            mostrarToast("error", detalle);
        } finally {
            setAccionesPorId((prev) => {
                const next = { ...prev };
                delete next[ent.id];
                return next;
            });
        }
    }

    function handleUsarSolicitud(sol) {
        setNombre(sol.nombre || "");
        setApellido(sol.apellido || "");
        setEmail(sol.email || "");
        setErrores({});
        setMensaje(null);
        setTimeout(() => {
            passwordInputRef.current?.focus();
            passwordInputRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
        }, 0);
    }

    function handleRechazarSolicitud(sol) {
        if (accionesSolicitudPorId[sol.id]) return;
        setSolicitudARechazar(sol);
    }

    async function confirmarRechazarSolicitud() {
        const sol = solicitudARechazar;
        if (!sol || accionesSolicitudPorId[sol.id]) return;

        setAccionesSolicitudPorId((prev) => ({ ...prev, [sol.id]: true }));
        try {
            await api(`/admin/solicitudes/${sol.id}`, {
                method: "PATCH",
                body: { estado: "rechazada" },
            });
            setSolicitudes((prev) => prev.filter((item) => item.id !== sol.id));
            setSolicitudARechazar(null);
            mostrarToast("exito", `Solicitud de ${sol.nombre} rechazada.`);
        } catch (err) {
            const detalle = err instanceof ApiError && err.data?.detail
                ? err.data.detail
                : "No se pudo rechazar la solicitud.";
            setSolicitudARechazar(null);
            mostrarToast("error", detalle);
        } finally {
            setAccionesSolicitudPorId((prev) => {
                const next = { ...prev };
                delete next[sol.id];
                return next;
            });
        }
    }

    async function cerrarSesion() {
        await cerrarSesionCompleta();
        router.replace("/login");
    }

    if (!autorizado) {
        return (
            <div className="admin-loading">
                <p>Verificando permisos de administrador...</p>
            </div>
        );
    }

    const totalEntrenadores = entrenadores.length;
    const activosEntrenadores = entrenadores.filter((ent) => ent.activo !== false).length;
    const inactivosEntrenadores = totalEntrenadores - activosEntrenadores;
    const eliminandoModal = Boolean(
        entrenadorAEliminar && accionesPorId[entrenadorAEliminar.id] === "delete"
    );
    const rechazandoModal = Boolean(
        solicitudARechazar && accionesSolicitudPorId[solicitudARechazar.id]
    );

    return (
        <div className="admin-page">
            <div className="admin-wrapper">

                <header className="admin-header">
                    <div>
                        <h1 className="admin-title">Panel de Administración — VolleyScan</h1>
                        <p className="admin-subtitle">
                            Sesión iniciada como: <strong>{adminInfo?.nombre} {adminInfo?.apellido}</strong> ({adminInfo?.email})
                        </p>
                    </div>
                    <button onClick={cerrarSesion} className="btn-logout">
                        Cerrar sesión
                    </button>
                </header>

                {/* Tarjetas de resumen */}
                <section className="admin-stats" aria-label="Resumen de entrenadores">
                    <article className="admin-stat-card admin-stat-card--total">
                        <span className="admin-stat-label">Total</span>
                        <strong className="admin-stat-value">{totalEntrenadores}</strong>
                    </article>
                    <article className="admin-stat-card admin-stat-card--active">
                        <span className="admin-stat-label">Activos</span>
                        <strong className="admin-stat-value">{activosEntrenadores}</strong>
                    </article>
                    <article className="admin-stat-card admin-stat-card--inactive">
                        <span className="admin-stat-label">Inactivos</span>
                        <strong className="admin-stat-value">{inactivosEntrenadores}</strong>
                    </article>
                </section>

                <SolicitudesPendientes
                    solicitudes={solicitudes}
                    cargando={cargandoSolicitudes}
                    accionesPorId={accionesSolicitudPorId}
                    onCrearCuenta={handleUsarSolicitud}
                    onRechazar={handleRechazarSolicitud}
                />

                <div className="admin-grid">

                    {/* Columna Izquierda: Formulario */}
                    <section className="admin-card">
                        <h2 className="card-title">Registrar Nuevo Entrenador</h2>
                        <p className="card-desc">
                            Las cuentas creadas aquí tendrán acceso directo al Panel de Entrenador.
                        </p>

                        {mensaje && (
                            <div className={`admin-alert ${mensaje.tipo === "exito" ? "alert-success" : "alert-error"}`}>
                                {mensaje.texto}
                            </div>
                        )}

                        <form onSubmit={handleCrearEntrenador} className="admin-form">
                            <div className="form-field">
                                <label htmlFor="nombre">Nombre</label>
                                <input
                                    id="nombre"
                                    type="text"
                                    value={nombre}
                                    onChange={(e) => setNombre(e.target.value)}
                                    placeholder="Ej. Carlos"
                                    className={errores.nombre ? "input-error" : ""}
                                />
                                {errores.nombre && <small className="error-msg">{errores.nombre}</small>}
                            </div>

                            <div className="form-field">
                                <label htmlFor="apellido">Apellido</label>
                                <input
                                    id="apellido"
                                    type="text"
                                    value={apellido}
                                    onChange={(e) => setApellido(e.target.value)}
                                    placeholder="Ej. Ramírez"
                                    className={errores.apellido ? "input-error" : ""}
                                />
                                {errores.apellido && <small className="error-msg">{errores.apellido}</small>}
                            </div>

                            <div className="form-field">
                                <label htmlFor="email">Correo Electrónico</label>
                                <input
                                    id="email"
                                    type="email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder="entrenador@volleyscan.com"
                                    className={errores.email ? "input-error" : ""}
                                />
                                {errores.email && (
                                    <small className="error-msg">
                                        {Array.isArray(errores.email) ? errores.email[0] : errores.email}
                                    </small>
                                )}
                            </div>

                            <div className="form-field">
                                <label htmlFor="password">Contraseña Temporal (Mín. 8 caracteres)</label>
                                <div className="password-wrap">
                                    <input
                                        ref={passwordInputRef}
                                        id="password"
                                        type={mostrarPassword ? "text" : "password"}
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        placeholder="••••••••"
                                        className={errores.password ? "input-error" : ""}
                                    />
                                    <button
                                        type="button"
                                        className="password-toggle"
                                        onClick={() => setMostrarPassword((prev) => !prev)}
                                        aria-label={mostrarPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                                    >
                                        {mostrarPassword ? <IconEyeOff /> : <IconEye />}
                                    </button>
                                </div>
                                {errores.password && (
                                    <small className="error-msg">
                                        {Array.isArray(errores.password) ? errores.password.join(" ") : errores.password}
                                    </small>
                                )}
                            </div>

                            <button type="submit" disabled={enviando} className="btn-submit">
                                {enviando ? "Creando cuenta..." : "Crear Cuenta de Entrenador"}
                            </button>
                        </form>
                    </section>

                    {/* Columna Derecha: Lista de Entrenadores */}
                    <section className="admin-card">
                        <h2 className="card-title">
                            Entrenadores Registrados ({entrenadores.length})
                        </h2>

                        {cargandoLista ? (
                            <p className="empty-text">Cargando entrenadores...</p>
                        ) : entrenadores.length === 0 ? (
                            <p className="empty-text">Aún no hay entrenadores registrados.</p>
                        ) : (
                            <div className="coach-list">
                                {entrenadores.map((ent) => {
                                    const estaActivo = ent.activo !== false;
                                    const accionEnCurso = accionesPorId[ent.id];
                                    const ocupado = Boolean(accionEnCurso);

                                    return (
                                        <div key={ent.id} className={`coach-item ${!estaActivo ? "coach-inactive" : ""}`}>
                                            <div>
                                                <div className="coach-name">
                                                    {ent.nombre} {ent.apellido}{" "}
                                                    <span className={estaActivo ? "coach-badge" : "coach-badge-off"}>
                                                        {estaActivo ? "Activo" : "Inactivo"}
                                                    </span>
                                                </div>
                                                <div className="coach-email">{ent.email}</div>
                                            </div>

                                            <div className="coach-actions">
                                                <button
                                                    type="button"
                                                    onClick={() => handleToggleActivo(ent)}
                                                    disabled={ocupado}
                                                    className="btn-action btn-toggle"
                                                >
                                                    {accionEnCurso === "toggle"
                                                        ? "Actualizando..."
                                                        : estaActivo
                                                            ? "Desactivar"
                                                            : "Activar"}
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleEliminar(ent)}
                                                    disabled={ocupado}
                                                    className="btn-action btn-delete"
                                                >
                                                    {accionEnCurso === "delete" ? "Eliminando..." : "Eliminar"}
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </section>

                </div>
            </div>

            <ModalConfirmar
                abierto={Boolean(entrenadorAEliminar)}
                titulo="¿Eliminar a este entrenador?"
                nombre={
                    entrenadorAEliminar
                        ? `${entrenadorAEliminar.nombre} ${entrenadorAEliminar.apellido}`.trim()
                        : ""
                }
                descripcion="Esta acción no se puede deshacer."
                cargando={eliminandoModal}
                onCancelar={() => {
                    if (!eliminandoModal) setEntrenadorAEliminar(null);
                }}
                onConfirmar={confirmarEliminar}
            />

            <ModalConfirmar
                abierto={Boolean(solicitudARechazar)}
                titulo="¿Rechazar esta solicitud?"
                nombre={
                    solicitudARechazar
                        ? `${solicitudARechazar.nombre} ${solicitudARechazar.apellido}`.trim()
                        : ""
                }
                descripcion="La solicitud pasará a estado rechazada."
                textoConfirmar="Rechazar"
                textoCargando="Rechazando..."
                cargando={rechazandoModal}
                onCancelar={() => {
                    if (!rechazandoModal) setSolicitudARechazar(null);
                }}
                onConfirmar={confirmarRechazarSolicitud}
            />

            <Toast toast={toast} onClose={cerrarToast} />
        </div>
    );
}
