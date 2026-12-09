"use client";

import { useState } from 'react';
import { FaTrashAlt } from 'react-icons/fa';
import { api, ApiError } from '@/lib/api';

/* ── Íconos SVG para toggle contraseña ── */
const IconEye = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24"
        fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
        <circle cx="12" cy="12" r="3" />
    </svg>
);

const IconEyeOff = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24"
        fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
        <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
);

function calcStrength(val) {
    if (!val) return 0;
    let s = 0;
    if (val.length >= 8) s++;
    if (/[A-Z]/.test(val)) s++;
    if (/[0-9]/.test(val)) s++;
    if (/[^A-Za-z0-9]/.test(val)) s++;
    return s;
}

const strengthLabels = ['', 'Débil', 'Regular', 'Buena', 'Fuerte'];
const strengthColors = ['', '#ef4444', '#f97316', '#eab308', '#22c55e'];
const strengthClasses = ['', 'weak', 'fair', 'good', 'strong'];

export default function SeccionSeguridad({
    showToast,
    onSolicitarEliminarCuenta,
    endpoint = '/usuario/perfil/password/',
    mostrarZonaPeligro = true,
    embedded = false,
}) {
    const [passActual, setPassActual] = useState('');
    const [passNueva, setPassNueva] = useState('');
    const [passConfirm, setPassConfirm] = useState('');
    const [showActual, setShowActual] = useState(false);
    const [showNueva, setShowNueva] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);
    const [enviando, setEnviando] = useState(false);
    const [errores, setErrores] = useState({});

    const strength = calcStrength(passNueva);

    function limpiarError(campo) {
        setErrores((prev) => {
            if (!prev[campo] && !prev.general) return prev;
            const copia = { ...prev };
            delete copia[campo];
            delete copia.general;
            return copia;
        });
    }

    function limpiarFormulario() {
        setPassActual('');
        setPassNueva('');
        setPassConfirm('');
        setErrores({});
    }

    async function handlePasswordSubmit(e) {
        e.preventDefault();
        if (enviando) return;

        const nextErr = {};
        if (!passActual) nextErr.password_actual = 'Introduce tu contraseña actual.';
        if (!passNueva) nextErr.password_nueva = 'Introduce la nueva contraseña.';
        else if (passNueva.length < 8) nextErr.password_nueva = 'Mínimo 8 caracteres.';
        if (!passConfirm) nextErr.password_confirm = 'Confirma la nueva contraseña.';
        else if (passNueva !== passConfirm) nextErr.password_confirm = 'Las contraseñas no coinciden.';

        if (Object.keys(nextErr).length > 0) {
            setErrores(nextErr);
            return;
        }

        setEnviando(true);
        setErrores({});
        try {
            const res = await api(endpoint, {
                method: 'PUT',
                body: { password_actual: passActual, password_nueva: passNueva },
            });
            limpiarFormulario();
            showToast(res?.mensaje ? `✓ ${res.mensaje}` : '✓ Contraseña actualizada correctamente.');
        } catch (err) {
            if (err instanceof ApiError && err.status === 401) return;
            const d = err instanceof ApiError ? err.data : null;
            const apiErr = {};
            if (d?.password_actual?.[0]) apiErr.password_actual = d.password_actual[0];
            if (d?.password_nueva?.[0]) apiErr.password_nueva = d.password_nueva[0];
            if (Object.keys(apiErr).length === 0) {
                apiErr.general = d?.detail ?? err?.message ?? 'No se pudo actualizar la contraseña.';
            }
            setErrores(apiErr);
        } finally {
            setEnviando(false);
        }
    }

    const formulario = (
        <form onSubmit={handlePasswordSubmit} noValidate>
            {/* Contraseña actual */}
            <div className="field-group">
                <label className="field-label" htmlFor="passActual">Contraseña actual</label>
                <div className="input-pass-wrap">
                    <input
                        className={`field-input-1${errores.password_actual ? ' input-error' : ''}`}
                        type={showActual ? 'text' : 'password'}
                        id="passActual"
                        placeholder="••••••••"
                        value={passActual}
                        disabled={enviando}
                        onChange={(e) => { setPassActual(e.target.value); limpiarError('password_actual'); }}
                    />
                    <button className="pass-toggle" type="button" onClick={() => setShowActual((p) => !p)}>
                        {showActual ? <IconEyeOff /> : <IconEye />}
                    </button>
                </div>
                {errores.password_actual && <span className="field-error">{errores.password_actual}</span>}
            </div>

            {/* Nueva contraseña */}
            <div className="field-group">
                <label className="field-label" htmlFor="passNueva">Nueva contraseña</label>
                <div className="input-pass-wrap">
                    <input
                        className={`field-input-1${errores.password_nueva ? ' input-error' : ''}`}
                        type={showNueva ? 'text' : 'password'}
                        id="passNueva"
                        placeholder="Mín. 8 caracteres"
                        value={passNueva}
                        disabled={enviando}
                        onChange={(e) => { setPassNueva(e.target.value); limpiarError('password_nueva'); }}
                    />
                    <button className="pass-toggle" type="button" onClick={() => setShowNueva((p) => !p)}>
                        {showNueva ? <IconEyeOff /> : <IconEye />}
                    </button>
                </div>
                {passNueva && (
                    <div className="password-strength">
                        <div className="strength-bars">
                            {[1, 2, 3, 4].map((i) => (
                                <span key={i} className={`strength-bar${i <= strength ? ` ${strengthClasses[strength]}` : ''}`} />
                            ))}
                        </div>
                        <span className="strength-label" style={{ color: strengthColors[strength] }}>
                            {strengthLabels[strength]}
                        </span>
                    </div>
                )}
                {errores.password_nueva && <span className="field-error">{errores.password_nueva}</span>}
            </div>

            {/* Confirmar contraseña */}
            <div className="field-group">
                <label className="field-label" htmlFor="passConfirm">Confirmar nueva contraseña</label>
                <div className="input-pass-wrap">
                    <input
                        className={`field-input-1${errores.password_confirm ? ' input-error' : ''}`}
                        type={showConfirm ? 'text' : 'password'}
                        id="passConfirm"
                        placeholder="Repite la nueva contraseña"
                        value={passConfirm}
                        disabled={enviando}
                        onChange={(e) => { setPassConfirm(e.target.value); limpiarError('password_confirm'); }}
                    />
                    <button className="pass-toggle" type="button" onClick={() => setShowConfirm((p) => !p)}>
                        {showConfirm ? <IconEyeOff /> : <IconEye />}
                    </button>
                </div>
                {errores.password_confirm && <span className="field-error">{errores.password_confirm}</span>}
                {errores.general && <span className="field-error">{errores.general}</span>}
            </div>

            <div className="form-actions">
                <button className="btn btn--secondary" type="button" disabled={enviando} onClick={limpiarFormulario}>
                    Cancelar
                </button>
                <button className="btn btn--primary" type="submit" disabled={enviando}>
                    {enviando ? 'Actualizando…' : 'Actualizar contraseña'}
                </button>
            </div>

            {mostrarZonaPeligro && onSolicitarEliminarCuenta && (
                <>
                    <hr className="section-divider" />
                    <div className="danger-zone">
                        <p className="danger-zone__title">Zona de peligro</p>
                        <p className="danger-zone__desc">Estas acciones son permanentes e irreversibles.</p>
                        <button className="btn btn--danger-outline" type="button" onClick={onSolicitarEliminarCuenta}>
                            <FaTrashAlt /> Eliminar cuenta
                        </button>
                    </div>
                </>
            )}
        </form>
    );

    if (embedded) return formulario;

    return (
        <section className="profile-section active" aria-labelledby="title-seguridad">
            <h2 className="section-title" id="title-seguridad">Cuenta y seguridad</h2>
            {formulario}
        </section>
    );
}
