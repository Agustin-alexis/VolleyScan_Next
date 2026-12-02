'use client';
import './Configuracion.css';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, ApiError, cerrarSesionCompleta } from '@/lib/api';
import SeccionGeneral from './SeccionGeneral';
import SeccionNotificaciones from './SeccionNotificaciones';
import SeccionSeguridad from './SeccionSeguridad';

const DEFAULTS = {
  unidad_medida: 'metric',
  idioma: 'es',
  calidad_video: 'alta',
  guardar_videos: true,
  notif_sesion: true,
  notif_analisis: true,
  notif_contenido: false,
  compartir_progreso: true,
  permitir_comentarios: false,
  visibilidad_analisis: 'solo',
};

const EDITABLE_KEYS = Object.keys(DEFAULTS);

const NAV_ITEMS = [
  { id: 'general', label: 'General' },
  { id: 'notificaciones', label: 'Notificaciones' },
  { id: 'seguridad', label: 'Seguridad' },
];

function extraerMensajeError(err, fallback) {
  if (err instanceof ApiError) {
    if (err.data?.detail) return String(err.data.detail);
    if (err.data && typeof err.data === 'object') {
      const primera = Object.values(err.data).flat().find((v) => typeof v === 'string');
      if (primera) return primera;
    }
    if (err.message) return err.message;
  }
  return fallback;
}

export default function Configuracion() {
  const router = useRouter();
  const [section, setSection] = useState('general');
  const [saved, setSaved] = useState(null);
  const [draft, setDraft] = useState(DEFAULTS);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [logoutModal, setLogoutModal] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const toast = useCallback((icon, msg, color = 'var(--accent)') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, icon, msg, color }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  const cargarConfiguracion = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await api('/panel/configuracion');
      const limpio = { ...DEFAULTS };
      for (const k of EDITABLE_KEYS) {
        if (data && data[k] !== undefined) limpio[k] = data[k];
      }
      setSaved(limpio);
      setDraft(limpio);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return;
      const msg = extraerMensajeError(err, 'No se pudo cargar tu configuración.');
      setLoadError(msg);
      toast('⚠', msg, 'var(--danger)');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    cargarConfiguracion();
  }, [cargarConfiguracion]);

  const cambios = useMemo(() => {
    if (!saved) return {};
    const diff = {};
    for (const k of EDITABLE_KEYS) {
      if (draft[k] !== saved[k]) diff[k] = draft[k];
    }
    return diff;
  }, [draft, saved]);

  const dirty = Object.keys(cambios).length > 0;
  const canSave = saved !== null && !loading && !saving && dirty;

  function updateField(key, value) {
    setDraft((prev) => ({ ...prev, [key]: value }));
  }

  function descartar() {
    if (!saved) return;
    setDraft(saved);
    toast('↩', 'Cambios descartados', 'var(--muted)');
  }

  async function saveAll() {
    if (!canSave) return;
    setSaving(true);
    try {
      const data = await api('/panel/configuracion', {
        method: 'PATCH',
        body: cambios,
      });
      const actualizado = { ...draft };
      for (const k of EDITABLE_KEYS) {
        if (data && data[k] !== undefined) actualizado[k] = data[k];
      }
      setSaved(actualizado);
      setDraft(actualizado);
      toast('✓', 'Configuración guardada correctamente', 'var(--success)');
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return;
      const msg = extraerMensajeError(err, 'No se pudo guardar la configuración.');
      toast('⚠', msg, 'var(--danger)');
    } finally {
      setSaving(false);
    }
  }

  async function confirmarLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    await cerrarSesionCompleta();
    router.replace('/login');
  }

  return (
    <main className="conf-main">
      <header className="topbar">
        <div className="topbar-left">
          <div className="page-title">
            ⚙ <span>Configuración</span>
          </div>
          {dirty && <div className="unsaved-badge">Cambios sin guardar</div>}
        </div>
        <div className="topbar-actions">
          <button
            type="button"
            className="btn btn-ghost"
            disabled={!dirty || saving || loading}
            onClick={descartar}
          >
            ↺ Descartar
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!canSave}
            onClick={saveAll}
          >
            {saving ? 'Guardando…' : 'Guardar cambios'}
          </button>
        </div>
      </header>

      <div className="content">
        <nav className="settings-nav">
          {NAV_ITEMS.map((n) => (
            <button
              key={n.id}
              type="button"
              className={`snav-item ${section === n.id ? 'active' : ''}`}
              onClick={() => setSection(n.id)}
            >
              {n.label}
            </button>
          ))}
        </nav>

        <section className="settings-content">
          {loading && (
            <div className="status-banner">Cargando tu configuración…</div>
          )}
          {!loading && loadError && (
            <div className="status-banner error">
              <span>{loadError}</span>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={cargarConfiguracion}
              >
                Reintentar
              </button>
            </div>
          )}

          {section === 'general' && (
            <SeccionGeneral
              draft={draft}
              disabled={loading || saving || saved === null}
              onChange={updateField}
              onSolicitarLogout={() => setLogoutModal(true)}
            />
          )}

          {section === 'notificaciones' && (
            <SeccionNotificaciones
              draft={draft}
              disabled={loading || saving || saved === null}
              onChange={updateField}
            />
          )}

          {section === 'seguridad' && (
            <SeccionSeguridad
              onToast={toast}
              onSolicitarLogout={() => setLogoutModal(true)}
            />
          )}
        </section>
      </div>

      {logoutModal && (
        <div className="modal-overlay open" role="dialog" aria-modal="true">
          <div className="modal">
            <button
              type="button"
              className="modal-close"
              onClick={() => !loggingOut && setLogoutModal(false)}
              aria-label="Cerrar"
            >
              ✕
            </button>
            <div className="modal-title">Cerrar sesión</div>
            <div className="modal-desc">
              ¿Seguro que deseas cerrar tu sesión actual en VolleyScan?
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-ghost"
                disabled={loggingOut}
                onClick={() => setLogoutModal(false)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-danger"
                disabled={loggingOut}
                onClick={confirmarLogout}
              >
                {loggingOut ? 'Cerrando…' : 'Cerrar sesión'}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="toast-container">
        {toasts.map((t) => (
          <div key={t.id} className="toast">
            <span>{t.icon}</span>
            <div style={{ flex: 1 }}>
              <div>{t.msg}</div>
              <div className="toast-bar" style={{ background: t.color }} />
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
