"use client";

import HistorialConReplay3D from "@/app/components/historial/HistorialConReplay3D";

// Historial de IA del deportista (con reconstrucción 3D y sincronización desde Django + MySQL)
export default function HistorialDeIAPage() {
    return (
        <HistorialConReplay3D
            titulo="Historial de IA"
            subtitulo="Consulta tus sesiones pasadas, puntajes por fase y visualiza la reconstrucción 3D de tus gestos."
        />
    );
}
