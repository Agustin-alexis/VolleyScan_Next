"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import Logo from "@/app/public/img/Logo.VS.jpg";
import "./solicitar-cuenta.css";

// Línea 9:
const API = (process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000/api").replace(/\/+$/, "");
const CAMPOS = ["nombre", "apellido", "email", "club", "mensaje"];

function extraerErroresCampos(datos) {
    const errs = {};
    if (datos && typeof datos === "object") {
        for (const campo of CAMPOS) {
            const val = datos[campo];
            if (val) errs[campo] = Array.isArray(val) ? val[0] : String(val);
        }
    }
    return errs;
}

export default function SolicitarCuentaPage() {
    const [form, setForm] = useState({
        nombre: "",
        apellido: "",
        email: "",
        club: "",
        mensaje: "",
    });
    const [errores, setErrores] = useState({});
    const [errorGeneral, setErrorGeneral] = useState("");
    const [exito, setExito] = useState("");
    const [enviando, setEnviando] = useState(false);

    const enviada = Boolean(exito);

    function handleChange(e) {
        const { id, value } = e.target;
        setForm((prev) => ({ ...prev, [id]: value }));
        setErrores((prev) => ({ ...prev, [id]: "" }));
        if (errorGeneral) setErrorGeneral("");
    }

    function validar() {
        const errs = {};
        if (!form.nombre.trim()) errs.nombre = "El nombre es obligatorio.";
        if (!form.apellido.trim()) errs.apellido = "El apellido es obligatorio.";
        if (!form.email.trim()) {
            errs.email = "El correo es obligatorio.";
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
            errs.email = "Introduce un correo válido.";
        }
        if (form.club.length > 150) errs.club = "Máximo 150 caracteres.";
        if (form.mensaje.length > 500) errs.mensaje = "Máximo 500 caracteres.";
        return errs;
    }

    async function handleSubmit(e) {
        e.preventDefault();
        if (enviada || enviando) return;

        const errs = validar();
        if (Object.keys(errs).length > 0) {
            setErrores(errs);
            return;
        }

        setEnviando(true);
        setErrores({});
        setErrorGeneral("");

        try {
            const res = await fetch(`${API}/solicitudes`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    nombre: form.nombre.trim(),
                    apellido: form.apellido.trim(),
                    email: form.email.trim(),
                    club: form.club.trim() || null,
                    mensaje: form.mensaje.trim() || null,
                }),
            });

            const datos = await res.json().catch(() => null);

            if (res.status === 429) {
                setErrorGeneral("Has enviado demasiadas solicitudes. Intenta de nuevo más tarde.");
                return;
            }

            if (!res.ok) {
                const porCampo = extraerErroresCampos(datos);
                if (Object.keys(porCampo).length > 0) {
                    setErrores(porCampo);
                    setErrorGeneral("Revisa los campos marcados en el formulario.");
                } else {
                    setErrorGeneral(datos?.detail || `No se pudo enviar la solicitud (HTTP ${res.status}).`);
                }
                return;
            }

            setExito(datos?.mensaje || "Solicitud enviada. El administrador la revisará.");
        } catch {
            setErrorGeneral("No se pudo conectar con el servidor. Verifica tu conexión e inténtalo de nuevo.");
        } finally {
            setEnviando(false);
        }
    }

    return (
        <main className="solicitud-page">
            <article className="solicitud-card" aria-labelledby="tituloSolicitud">
                <header className="solicitud-header">
                    <div className="solicitud-logo">
                        <Link href="/">
                            <Image src={Logo} alt="Logo VolleyScan" className="solicitud-logo__img" width={48} height={48} />
                        </Link>
                        <h2>VolleyScan</h2>
                    </div>
                    <h1 id="tituloSolicitud">Solicitar cuenta de entrenador</h1>
                    <p className="solicitud-subtitulo">
                        Completa tus datos para que el administrador habilite tu acceso al panel técnico.
                    </p>
                </header>

                {exito && (
                    <div className="solicitud-alerta solicitud-alerta--exito" role="status">
                        {exito}
                    </div>
                )}

                {errorGeneral && (
                    <div className="solicitud-alerta solicitud-alerta--error" role="alert">
                        {errorGeneral}
                    </div>
                )}

                <form className="solicitud-form" onSubmit={handleSubmit} noValidate>
                    <div className="solicitud-fila">
                        <div className="solicitud-grupo">
                            <label htmlFor="nombre">Nombre</label>
                            <input
                                id="nombre"
                                type="text"
                                placeholder="Tu nombre"
                                value={form.nombre}
                                onChange={handleChange}
                                disabled={enviada || enviando}
                                maxLength={100}
                                className={errores.nombre ? "input-error" : ""}
                            />
                            {errores.nombre && <p className="solicitud-error">{errores.nombre}</p>}
                        </div>

                        <div className="solicitud-grupo">
                            <label htmlFor="apellido">Apellido</label>
                            <input
                                id="apellido"
                                type="text"
                                placeholder="Tu apellido"
                                value={form.apellido}
                                onChange={handleChange}
                                disabled={enviada || enviando}
                                maxLength={100}
                                className={errores.apellido ? "input-error" : ""}
                            />
                            {errores.apellido && <p className="solicitud-error">{errores.apellido}</p>}
                        </div>
                    </div>

                    <div className="solicitud-grupo">
                        <label htmlFor="email">Correo electrónico</label>
                        <input
                            id="email"
                            type="email"
                            placeholder="entrenador@club.com"
                            value={form.email}
                            onChange={handleChange}
                            disabled={enviada || enviando}
                            maxLength={150}
                            autoComplete="email"
                            className={errores.email ? "input-error" : ""}
                        />
                        {errores.email && <p className="solicitud-error">{errores.email}</p>}
                    </div>

                    <div className="solicitud-grupo">
                        <label htmlFor="club">Club o institución (opcional)</label>
                        <input
                            id="club"
                            type="text"
                            placeholder="Ej. Club Deportivo Volley"
                            value={form.club}
                            onChange={handleChange}
                            disabled={enviada || enviando}
                            maxLength={150}
                            className={errores.club ? "input-error" : ""}
                        />
                        {errores.club && <p className="solicitud-error">{errores.club}</p>}
                    </div>

                    <div className="solicitud-grupo">
                        <label htmlFor="mensaje">Mensaje (opcional)</label>
                        <textarea
                            id="mensaje"
                            rows={3}
                            placeholder="Cuéntanos brevemente sobre tu equipo o categoría..."
                            value={form.mensaje}
                            onChange={handleChange}
                            disabled={enviada || enviando}
                            maxLength={500}
                            className={errores.mensaje ? "input-error" : ""}
                        />
                        {errores.mensaje && <p className="solicitud-error">{errores.mensaje}</p>}
                    </div>

                    <button
                        type="submit"
                        className="solicitud-btn"
                        disabled={enviada || enviando}
                    >
                        {enviando
                            ? "Enviando solicitud…"
                            : enviada
                                ? "Solicitud enviada"
                                : "Enviar solicitud"}
                    </button>
                </form>

                <div className="solicitud-footer">
                    <Link className="solicitud-link" href="/login">
                        Volver al inicio de sesión
                    </Link>
                </div>
            </article>
        </main>
    );
}
