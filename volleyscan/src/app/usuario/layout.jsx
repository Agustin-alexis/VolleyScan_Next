"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getToken, getUsuario } from "@/lib/api";
import SidebarUsuario from "../components/SidebarUsuario";
import CampanaAvisos from "../components/avisos/CampanaAvisos";
import "./usuario.css";

export default function UsuarioLayout({ children }) {
    const router = useRouter();
    const [listo, setListo] = useState(false);

    useEffect(() => {
        const token = getToken();
        const rol = String(getUsuario()?.rol ?? "").trim().toLowerCase();

        // Verifica si NO hay token o si el rol NO es "atleta"
        if (!token) {
            router.replace("/login");
            return;
        }
        if (rol !== "atleta") {
            if (rol === "admin" || rol === "administrador") {
                router.replace("/admin");
            } else if (rol === "entrenador" || rol === "coach") {
                router.replace("/panel_entrenador/dashboard");
            } else {
                router.replace("/login");
            }
            return;
        }
        setListo(true);
    }, [router]);

    // Mientras verifica la sesión, no muestra nada en pantalla
    if (!listo) return null;

    return (
        <div className="usuario-shell">
            <SidebarUsuario />

            {/* Campana de avisos: flotante arriba a la derecha */}
            <CampanaAvisos />

            <main className="usuario-main" style={{ flex: 1, minWidth: 0 }}>
                {children}
            </main>
        </div>
    );
}