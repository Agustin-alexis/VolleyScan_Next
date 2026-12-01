// ─────────────────────────────────────────────────────────────
// proxy.js — Next.js 16 Proxy
//
// La sesión JWT (vs_token y vs_usuario) se almacena exclusivamente en
// localStorage y se valida en cliente desde los layouts (/usuario/layout.jsx,
// /panel_entrenador/layout.jsx, /admin/layout.jsx) y /login/page.jsx.
// No se exigen cookies de servidor para evitar bucles de redirección.
// ─────────────────────────────────────────────────────────────

import { NextResponse } from 'next/server';

export function proxy() {
    return NextResponse.next();
}

export const config = {
    matcher: [
        '/usuario/:path*',
        '/panel_entrenador/:path*',
        '/admin/:path*',
        '/login',
        '/registro',
    ],
};
