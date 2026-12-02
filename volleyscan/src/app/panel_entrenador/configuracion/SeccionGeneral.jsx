'use client';
import './SeccionGeneral.css';

export default function SeccionGeneral({ draft, disabled, onChange, onSolicitarLogout }) {
  return (
    <div className="settings-section active">
      <header className="section-header">
        <div className="section-title">General</div>
        <div className="section-desc">
          Ajusta las preferencias generales de tu cuenta de entrenador.
        </div>
      </header>

      <div className="gen-grid">
        <div className="gen-main">
          <div className="setting-card">
            <div className="field-row">
              <div className="field-info">
                <div className="field-name">Unidad de medida</div>
              </div>
              <select
                className="field-select"
                value={draft.unidad_medida}
                disabled={disabled}
                onChange={(e) => onChange('unidad_medida', e.target.value)}
              >
                <option value="metric">Métrico (kg, cm)</option>
                <option value="imperial">Imperial (lb, in)</option>
              </select>
            </div>

            <div className="field-row">
              <div className="field-info">
                <div className="field-name">Idioma</div>
              </div>
              <select
                className="field-select"
                value={draft.idioma}
                disabled={disabled}
                onChange={(e) => onChange('idioma', e.target.value)}
              >
                <option value="es">Español</option>
                <option value="en">English</option>
                <option value="pt">Português</option>
              </select>
            </div>

            <div className="field-row">
              <div className="field-info">
                <div className="field-name">Calidad de video para análisis</div>
              </div>
              <select
                className="field-select"
                value={draft.calidad_video}
                disabled={disabled}
                onChange={(e) => onChange('calidad_video', e.target.value)}
              >
                <option value="baja">Baja</option>
                <option value="media">Media</option>
                <option value="alta">Alta</option>
                <option value="auto">Automática</option>
              </select>
            </div>

            <div className="field-row">
              <div className="field-info">
                <div className="field-name">Guardar videos automáticamente</div>
                <div className="field-desc">
                  Los videos de análisis se guardan en el historial
                </div>
              </div>
              <label className="toggle">
                <input
                  type="checkbox"
                  checked={Boolean(draft.guardar_videos)}
                  disabled={disabled}
                  onChange={(e) => onChange('guardar_videos', e.target.checked)}
                />
                <div className="toggle-slider" />
              </label>
            </div>
          </div>
        </div>

        <div className="gen-side">
          <div className="setting-card">
            <div className="setting-card-title">Privacidad rápida</div>
            <div className="gen-side-label">Quién puede ver mis análisis</div>
            <select
              className="field-select gen-side-select"
              value={draft.visibilidad_analisis}
              disabled={disabled}
              onChange={(e) => onChange('visibilidad_analisis', e.target.value)}
            >
              <option value="solo">Solo yo</option>
              <option value="entrenador">Entrenador</option>
              <option value="equipo">Mi equipo</option>
              <option value="todos">Todos</option>
            </select>

            <div className="field-row">
              <div className="field-info">
                <div className="field-name">Permitir comentarios</div>
              </div>
              <label className="toggle">
                <input
                  type="checkbox"
                  checked={Boolean(draft.permitir_comentarios)}
                  disabled={disabled}
                  onChange={(e) => onChange('permitir_comentarios', e.target.checked)}
                />
                <div className="toggle-slider" />
              </label>
            </div>

            <div className="field-row">
              <div className="field-info">
                <div className="field-name">Compartir progreso</div>
              </div>
              <label className="toggle">
                <input
                  type="checkbox"
                  checked={Boolean(draft.compartir_progreso)}
                  disabled={disabled}
                  onChange={(e) => onChange('compartir_progreso', e.target.checked)}
                />
                <div className="toggle-slider" />
              </label>
            </div>

            <button
              type="button"
              className="btn btn-danger gen-logout-btn"
              onClick={onSolicitarLogout}
            >
              Cerrar sesión
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
