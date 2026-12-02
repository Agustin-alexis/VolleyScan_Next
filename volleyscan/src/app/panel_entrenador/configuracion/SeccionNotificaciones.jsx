'use client';
import './SeccionNotificaciones.css';

const ITEMS = [
  {
    key: 'notif_sesion',
    name: 'Sesiones y entrenamientos',
    desc: 'Avisos relacionados con sesiones programadas y actividad del equipo.',
  },
  {
    key: 'notif_analisis',
    name: 'Resultados de análisis IA',
    desc: 'Notificaciones cuando hay nuevos análisis biomecánicos disponibles.',
  },
  {
    key: 'notif_contenido',
    name: 'Nuevo contenido y novedades',
    desc: 'Alertas sobre nuevo material educativo y actualizaciones de la plataforma.',
  },
];

export default function SeccionNotificaciones({ draft, disabled, onChange }) {
  return (
    <div className="settings-section active">
      <header className="section-header">
        <div className="section-title">Notificaciones</div>
        <div className="section-desc">
          Elige qué alertas del sistema quieres recibir en tu cuenta.
        </div>
      </header>

      <div className="setting-card notif-card-gap">
        <div className="setting-card-title">Preferencias de alertas</div>
        {ITEMS.map((item) => (
          <div key={item.key} className="field-row">
            <div className="field-info">
              <div className="field-name">{item.name}</div>
              <div className="field-desc">{item.desc}</div>
            </div>
            <label className="toggle">
              <input
                type="checkbox"
                checked={Boolean(draft[item.key])}
                disabled={disabled}
                onChange={(e) => onChange(item.key, e.target.checked)}
              />
              <div className="toggle-slider" />
            </label>
          </div>
        ))}
      </div>
    </div>
  );
}
