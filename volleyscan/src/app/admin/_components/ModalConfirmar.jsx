"use client";

import { useEffect } from "react";
import "./ModalConfirmar.css";

export default function ModalConfirmar({
    abierto,
    titulo = "¿Eliminar a este entrenador?",
    nombre = "",
    descripcion = "Esta acción no se puede deshacer.",
    textoCancelar = "Cancelar",
    textoConfirmar = "Eliminar",
    textoCargando = "Eliminando...",
    cargando = false,
    onCancelar,
    onConfirmar,
}) {
    useEffect(() => {
        if (!abierto) return undefined;

        function handleKeyDown(e) {
            if (e.key === "Escape" && !cargando) {
                onCancelar?.();
            }
        }

        document.addEventListener("keydown", handleKeyDown);
        return () => document.removeEventListener("keydown", handleKeyDown);
    }, [abierto, cargando, onCancelar]);

    if (!abierto) return null;

    function handleOverlayClick(e) {
        if (e.target === e.currentTarget && !cargando) {
            onCancelar?.();
        }
    }

    return (
        <div
            className="admin-modal-overlay"
            onClick={handleOverlayClick}
            role="presentation"
        >
            <div
                className="admin-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="modal-confirmar-titulo"
                aria-describedby="modal-confirmar-desc"
            >
                <h3 id="modal-confirmar-titulo" className="admin-modal__title">
                    {titulo}
                </h3>

                <p id="modal-confirmar-desc" className="admin-modal__text">
                    {nombre ? (
                        <>
                            Se eliminará a <strong>{nombre}</strong>. {descripcion}
                        </>
                    ) : (
                        descripcion
                    )}
                </p>

                <div className="admin-modal__actions">
                    <button
                        type="button"
                        className="admin-modal__btn admin-modal__btn--cancel"
                        onClick={onCancelar}
                        disabled={cargando}
                    >
                        {textoCancelar}
                    </button>
                    <button
                        type="button"
                        className="admin-modal__btn admin-modal__btn--danger"
                        onClick={onConfirmar}
                        disabled={cargando}
                    >
                        {cargando ? textoCargando : textoConfirmar}
                    </button>
                </div>
            </div>
        </div>
    );
}
