"use client";

import { useEffect } from "react";
import "./Toast.css";

export default function Toast({ toast, duracion = 4000, onClose }) {
    useEffect(() => {
        if (!toast) return undefined;

        const timer = setTimeout(() => {
            onClose?.();
        }, duracion);

        return () => clearTimeout(timer);
    }, [toast, duracion, onClose]);

    if (!toast) return null;

    const esError = toast.tipo === "error";

    return (
        <div
            className={`admin-toast ${esError ? "admin-toast--error" : "admin-toast--success"}`}
            role={esError ? "alert" : "status"}
            aria-live="polite"
        >
            <span className="admin-toast__text">{toast.texto}</span>
            <button
                type="button"
                className="admin-toast__close"
                onClick={onClose}
                aria-label="Cerrar notificación"
            >
                ×
            </button>
        </div>
    );
}
