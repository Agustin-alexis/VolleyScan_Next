'use client';
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import FormularioContrasena from '../../usuario/perfil/_components/SeccionSeguridad';
import './SeccionSeguridad.css';

function formatearFecha(iso) {
  if (!iso) return 'Sin registro';
  try {
    return new Date(iso).toLocaleString('es-CO', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  } catch {
    return String(iso);
  }
}

export default function SeccionSeguridad({ onToast, onSolicitarLogout }) {
  const [dispositivos, setDispositivos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [procesando, setProcesando] = useState(false);
  const [confirmacion, setConfirmacion] = useState(null);

  const cargarDispositivos = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const lista = await api('/usuario/dispositivos/');
      setDispositivos(Array.isArray(lista) ? lista : []);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return;
      setError(err?.message || 'No se pudieron cargar los dispositivos activos.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarDispositivos();
  }, [cargarDispositivos]);

  async function ejecutarAccionConfirmada() {
    if (!confirmacion || procesando) return;
    setProcesando(true);
    try {
      if (confirmacion.tipo === 'uno') {
        await api(`/usuario/dispositivos/${confirmacion.dispositivo.id}/`, {
          method: 'DELETE',
        });
        onToast('✓', 'Sesión cerrada en el dispositivo.', 'var(--success)');
      } else if (confirmacion.tipo === 'otros') {
        const res = await api('/usuario/dispositivos/cerrar-otros/', {
          method: 'POST',
        });
        const n = res?.cerrados ?? 0;
        onToast(
          '✓',
          n > 0
            ? `Se cerraron ${n} sesión(es) en otros dispositivos.`
            : 'No había otras sesiones activas.',
          'var(--success)'
        );
      }
      setConfirmacion(null);
      await cargarDispositivos();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return;
      onToast('⚠', err?.message || 'No se pudo completar la acción.', 'var(--danger)');
    } finally {
      setProcesando(false);
    }
  }

  const hayOtros = dispositivos.some((d) => !d.actual);

  return (
    <div className="settings-section active">
      <header className="section-header">
        <div className="section-title">Seguridad</div>
        <div className="section-desc">
          Gestiona los dispositivos con sesión activa y la seguridad de tu cuenta.
        </div>
      </header>

      <div className="seg-stack">
        <div className="setting-card seg-pwd-form">
          <div className="setting-card-title">Contraseña</div>
          <FormularioContrasena
            endpoint="/panel/perfil/password"
            mostrarZonaPeligro={false}
            embedded
            showToast={(msg) => onToast('✓', msg, 'var(--success)')}
          />
        </div>

        <div className="setting-card">
          <div className="seg-dev-header">
            <div className="setting-card-title">Dispositivos activos</div>
            {hayOtros && (
              <button
                type="button"
                className="btn btn-danger seg-btn-sm"
                disabled={procesando}
                onClick={() => setConfirmacion({ tipo: 'otros' })}
              >
                Cerrar otros dispositivos
              </button>
            )}
          </div>

          {cargando && <div className="seg-state">Cargando dispositivos…</div>}

          {!cargando && error && (
            <div className="seg-state seg-error">
              <span>{error}</span>
              <button
                type="button"
                className="btn btn-ghost seg-btn-sm"
                onClick={cargarDispositivos}
              >
                Reintentar
              </button>
            </div>
          )}

          {!cargando && !error && dispositivos.length === 0 && (
            <div className="seg-state">No se encontraron dispositivos activos.</div>
          )}

          {!cargando && !error && dispositivos.length > 0 && (
            <div className="seg-dev-list">
              {dispositivos.map((d) => (
                <div key={d.id} className="seg-dev-row">
                  <div className="seg-dev-info">
                    <div className="seg-dev-title">
                      <span>{d.nombre || 'Dispositivo'}</span>
                      {d.actual && (
                        <span className="seg-badge-actual">Este dispositivo</span>
                      )}
                    </div>
                    <div className="seg-dev-meta">
                      {d.tipo || 'escritorio'} · IP {d.ip || 'desconocida'} · Último
                      acceso: {formatearFecha(d.ultimo_acceso)}
                    </div>
                  </div>
                  {d.actual ? (
                    <button
                      type="button"
                      className="btn btn-ghost seg-btn-sm"
                      onClick={onSolicitarLogout}
                    >
                      Cerrar sesión
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-danger seg-btn-sm"
                      disabled={procesando}
                      onClick={() => setConfirmacion({ tipo: 'uno', dispositivo: d })}
                    >
                      Cerrar
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {confirmacion && (
        <div className="modal-overlay open" role="dialog" aria-modal="true">
          <div className="modal">
            <button
              type="button"
              className="modal-close"
              onClick={() => !procesando && setConfirmacion(null)}
              aria-label="Cerrar"
            >
              ✕
            </button>
            <div className="modal-title">
              {confirmacion.tipo === 'otros'
                ? 'Cerrar otros dispositivos'
                : 'Cerrar sesión remota'}
            </div>
            <div className="modal-desc">
              {confirmacion.tipo === 'otros'
                ? 'Se cerrarán todas las demás sesiones activas excepto la de este navegador.'
                : `¿Seguro que deseas cerrar la sesión en "${confirmacion.dispositivo?.nombre || 'este dispositivo'}"?`}
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-ghost"
                disabled={procesando}
                onClick={() => setConfirmacion(null)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-danger"
                disabled={procesando}
                onClick={ejecutarAccionConfirmada}
              >
                {procesando ? 'Cerrando…' : 'Confirmar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
