"use client";

import "./SolicitudesPendientes.css";

export default function SolicitudesPendientes({
    solicitudes = [],
    cargando = false,
    accionesPorId = {},
    onCrearCuenta,
    onRechazar,
}) {
    const cantidad = solicitudes.length;
    const tienePendientes = cantidad > 0;

    return (
        <section
            className={`admin-solicitudes ${tienePendientes ? "admin-solicitudes--alerta" : ""}`}
            aria-label="Solicitudes pendientes de entrenador"
        >
            <div className="admin-solicitudes__head">
                <h2 className="admin-solicitudes__title">
                    Solicitudes pendientes ({cantidad})
                </h2>
                {tienePendientes && (
                    <span className="admin-solicitudes__badge">
                        Requiere revisión
                    </span>
                )}
            </div>

            {cargando ? (
                <p className="admin-solicitudes__empty">Cargando solicitudes...</p>
            ) : cantidad === 0 ? (
                <p className="admin-solicitudes__empty">No hay solicitudes pendientes.</p>
            ) : (
                <div className="admin-solicitudes__list">
                    {solicitudes.map((sol) => {
                        const ocupado = Boolean(accionesPorId[sol.id]);
                        return (
                            <article key={sol.id} className="solicitud-item">
                                <div className="solicitud-item__info">
                                    <div className="solicitud-item__name">
                                        {sol.nombre} {sol.apellido}
                                    </div>
                                    <div className="solicitud-item__email">{sol.email}</div>
                                    {sol.club && (
                                        <div className="solicitud-item__meta">
                                            <strong>Club / Institución:</strong> {sol.club}
                                        </div>
                                    )}
                                    {sol.mensaje && (
                                        <p className="solicitud-item__msg">{sol.mensaje}</p>
                                    )}
                                </div>

                                <div className="solicitud-item__actions">
                                    <button
                                        type="button"
                                        className="solicitud-item__btn solicitud-item__btn--create"
                                        onClick={() => onCrearCuenta?.(sol)}
                                        disabled={ocupado}
                                    >
                                        Crear cuenta
                                    </button>
                                    <button
                                        type="button"
                                        className="solicitud-item__btn solicitud-item__btn--reject"
                                        onClick={() => onRechazar?.(sol)}
                                        disabled={ocupado}
                                    >
                                        {ocupado ? "Rechazando..." : "Rechazar"}
                                    </button>
                                </div>
                            </article>
                        );
                    })}
                </div>
            )}
        </section>
    );
}
