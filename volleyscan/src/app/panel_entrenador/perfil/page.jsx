'use client';

import { useState, useEffect, useCallback } from 'react';
import styles from './Perfil.module.css';
import { api, ApiError, actualizarUsuario } from '@/lib/api';
import {
    FaCertificate,
    FaCheck,
    FaCircleCheck,
    FaCircleInfo,
    FaEye,
    FaPen,
    FaPlus,
    FaRegClock,
    FaTrash,
    FaTrophy,
    FaXmark,
} from 'react-icons/fa6';

const NIVELES = [
    { value: 'principiante', label: 'Principiante' },
    { value: 'intermedio', label: 'Intermedio' },
    { value: 'avanzado', label: 'Avanzado' },
    { value: 'profesional', label: 'Profesional' },
];

const EMPTY_PROFILE = {
    nombre: '',
    apellido: '',
    email: '',
    phone: '',
    club: '',
    experience: '',
    level: 'intermedio',
};

function etiquetaNivel(valor) {
    const encontrado = NIVELES.find((n) => n.value === valor);
    return encontrado ? encontrado.label : (valor || 'Sin definir');
}

function normalizarPerfil(data) {
    const nivelCrudo = String(data?.nivel || '').toLowerCase();
    const nivelValido = NIVELES.some((n) => n.value === nivelCrudo) ? nivelCrudo : 'intermedio';
    return {
        nombre: data?.nombre || '',
        apellido: data?.apellido || '',
        email: data?.email || '',
        phone: data?.telefono || '',
        club: data?.club || '',
        experience: data?.experiencia != null && data?.experiencia !== '' ? String(data.experiencia) : '',
        level: nivelValido,
    };
}

function normalizarLogro(l) {
    return {
        id: l.id,
        title: l.titulo ?? l.title ?? '',
        description: l.descripcion ?? l.description ?? '',
        icon: l.icono ?? l.icon ?? '🏆',
    };
}

function mensajeErrorApi(err, fallback) {
    if (err instanceof ApiError && err.data) {
        if (typeof err.data.detail === 'string') return err.data.detail;
        const primero = Object.values(err.data)[0];
        if (Array.isArray(primero) && primero[0]) return String(primero[0]);
        if (typeof primero === 'string') return primero;
    }
    return fallback;
}

export default function Perfil() {
    const [cargando, setCargando] = useState(true);
    const [guardando, setGuardando] = useState(false);
    const [guardandoLogro, setGuardandoLogro] = useState(false);
    const [eliminandoId, setEliminandoId] = useState(null);

    const [isEditing, setIsEditing] = useState(false);
    const [profile, setProfile] = useState(EMPTY_PROFILE);
    const [form, setForm] = useState(EMPTY_PROFILE);
    const [achievements, setAchievements] = useState([]);
    const [modal, setModal] = useState(false);
    const [newA, setNewA] = useState({ title: '', description: '', icon: '🏆' });
    const [toast, setToast] = useState({ show: false, msg: '' });

    const showToast = useCallback((msg) => {
        setToast({ show: true, msg });
        setTimeout(() => setToast((t) => ({ ...t, show: false })), 3000);
    }, []);

    // 1. Cargar perfil real y logros desde el backend
    useEffect(() => {
        let cancelado = false;

        async function cargarPerfil() {
            setCargando(true);
            try {
                const data = await api('/panel/perfil');
                if (cancelado) return;
                const datosPerfil = normalizarPerfil(data);
                setProfile(datosPerfil);
                setForm(datosPerfil);
                setAchievements(
                    Array.isArray(data.logros) ? data.logros.map(normalizarLogro) : []
                );
            } catch (err) {
                if (!cancelado) {
                    showToast(mensajeErrorApi(err, 'No se pudo cargar la información del perfil'));
                }
            } finally {
                if (!cancelado) setCargando(false);
            }
        }

        cargarPerfil();
        return () => {
            cancelado = true;
        };
    }, [showToast]);

    // 2. Guardar cambios en el servidor mediante PATCH /api/panel/perfil
    async function saveProfile() {
        if (guardando) return;
        if (!form.nombre.trim()) {
            showToast('El nombre no puede estar vacío');
            return;
        }
        if (!form.apellido.trim()) {
            showToast('El apellido no puede estar vacío');
            return;
        }

        let experienciaVal = null;
        if (String(form.experience).trim() !== '') {
            const num = Number(form.experience);
            if (!Number.isInteger(num) || num < 0 || num > 80) {
                showToast('Los años de experiencia deben estar entre 0 y 80');
                return;
            }
            experienciaVal = num;
        }

        setGuardando(true);
        try {
            const dataActualizada = await api('/panel/perfil', {
                method: 'PATCH',
                body: {
                    nombre: form.nombre.trim(),
                    apellido: form.apellido.trim(),
                    telefono: form.phone.trim(),
                    club: form.club.trim(),
                    experiencia: experienciaVal,
                    nivel: form.level,
                },
            });

            const datosNuevos = normalizarPerfil(dataActualizada);
            setProfile(datosNuevos);
            setForm(datosNuevos);
            actualizarUsuario({
                nombre: dataActualizada.nombre,
                apellido: dataActualizada.apellido,
                nivel: dataActualizada.nivel,
            });
            setIsEditing(false);
            showToast('Perfil actualizado correctamente');
        } catch (err) {
            showToast(mensajeErrorApi(err, 'Error al actualizar el perfil'));
        } finally {
            setGuardando(false);
        }
    }

    function cancelEdit() {
        setForm(profile);
        setIsEditing(false);
        showToast('Edición cancelada');
    }

    // 3. Crear logro real mediante POST /api/panel/perfil/logros
    async function addAchievement(e) {
        if (e) e.preventDefault();
        if (guardandoLogro) return;
        if (!newA.title.trim()) {
            showToast('El título es obligatorio');
            return;
        }
        if (!newA.description.trim()) {
            showToast('La descripción es obligatoria');
            return;
        }

        setGuardandoLogro(true);
        try {
            const creado = await api('/panel/perfil/logros', {
                method: 'POST',
                body: {
                    titulo: newA.title.trim(),
                    descripcion: newA.description.trim(),
                    icono: newA.icon.trim() || '🏆',
                },
            });
            const logroNorm = normalizarLogro(creado);
            setAchievements((prev) => [logroNorm, ...prev]);
            setModal(false);
            setNewA({ title: '', description: '', icon: '🏆' });
            showToast(`"${logroNorm.title}" añadido`);
        } catch (err) {
            showToast(mensajeErrorApi(err, 'No se pudo guardar el logro'));
        } finally {
            setGuardandoLogro(false);
        }
    }

    // 4. Eliminar logro real mediante DELETE /api/panel/perfil/logros/<id>
    async function deleteAchievement(id) {
        if (eliminandoId !== null) return;
        if (!window.confirm('¿Eliminar este logro?')) return;

        setEliminandoId(id);
        try {
            await api(`/panel/perfil/logros/${encodeURIComponent(id)}`, {
                method: 'DELETE',
            });
            setAchievements((prev) => prev.filter((a) => a.id !== id));
            showToast('Logro eliminado');
        } catch (err) {
            showToast(mensajeErrorApi(err, 'No se pudo eliminar el logro'));
        } finally {
            setEliminandoId(null);
        }
    }

    const nombreCompleto = `${profile.nombre} ${profile.apellido}`.trim() || 'Entrenador';
    const initials = nombreCompleto
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((n) => n[0])
        .join('')
        .toUpperCase() || 'EN';

    return (
        <div className={styles['perf-main']}>
            <article className={styles['profile-container']}>
                <header className={styles['page-head']}>
                    <div>
                        <h1 className={styles['page-title']}>Mi Perfil</h1>
                        <p className={styles['page-subtitle']}>
                            Información personal, trayectoria y logros como entrenador
                        </p>
                    </div>
                </header>

                {cargando ? (
                    <div className={styles['estado-carga']} role="status">
                        Cargando perfil…
                    </div>
                ) : (
                    <>
                        {/* Header */}
                        <header className={styles['profile-header']}>
                            <figure className={styles['profile-avatar']}>
                                <span>{initials}</span>
                            </figure>
                            <section className={styles['profile-info']}>
                                <h2 className={styles['profile-name']}>{nombreCompleto}</h2>
                                <p className={styles['profile-badge']}>
                                    Entrenador principal{profile.club ? ` · ${profile.club}` : ''}
                                </p>
                                <ul className={styles['profile-tags']}>
                                    <li className={styles.tag}>
                                        <FaCertificate /> {etiquetaNivel(profile.level)}
                                    </li>
                                    {profile.experience !== '' && (
                                        <li className={styles.tag}>
                                            <FaRegClock /> {profile.experience} {Number(profile.experience) === 1 ? 'año' : 'años'} de experiencia
                                        </li>
                                    )}
                                </ul>
                            </section>
                            <button
                                type="button"
                                className={styles['edit-main-btn']}
                                onClick={() => {
                                    setForm(profile);
                                    setIsEditing((e) => !e);
                                }}
                            >
                                {isEditing ? <FaEye /> : <FaPen />}
                                {isEditing ? 'Ver perfil' : 'Editar perfil'}
                            </button>
                        </header>

                        <section className={styles['profile-grid']}>
                            {/* Info card */}
                            <article className={styles['info-card']}>
                                <header className={styles['card-header']}>
                                    <h3 className={styles['card-title']}>
                                        <FaCircleInfo /> Información personal
                                    </h3>
                                </header>

                                <section className={styles['form-group']}>
                                    <label>Nombre</label>
                                    <section className={styles['form-field']}>
                                        {isEditing ? (
                                            <input
                                                type="text"
                                                className={styles['field-input']}
                                                value={form.nombre}
                                                maxLength={100}
                                                onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))}
                                            />
                                        ) : (
                                            <span className={styles['field-value']}>{profile.nombre || '—'}</span>
                                        )}
                                    </section>
                                </section>

                                <section className={styles['form-group']}>
                                    <label>Apellido</label>
                                    <section className={styles['form-field']}>
                                        {isEditing ? (
                                            <input
                                                type="text"
                                                className={styles['field-input']}
                                                value={form.apellido}
                                                maxLength={100}
                                                onChange={(e) => setForm((f) => ({ ...f, apellido: e.target.value }))}
                                            />
                                        ) : (
                                            <span className={styles['field-value']}>{profile.apellido || '—'}</span>
                                        )}
                                    </section>
                                </section>

                                <section className={styles['form-group']}>
                                    <label>Correo electrónico (No editable)</label>
                                    <section className={styles['form-field']}>
                                        <span className={styles['field-value']} style={{ color: '#94a3b8' }}>
                                            {profile.email || '—'}
                                        </span>
                                    </section>
                                </section>

                                <section className={styles['form-group']}>
                                    <label>Teléfono</label>
                                    <section className={styles['form-field']}>
                                        {isEditing ? (
                                            <input
                                                type="tel"
                                                className={styles['field-input']}
                                                placeholder="Ej: +57 310 000 0000"
                                                maxLength={40}
                                                value={form.phone}
                                                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                                            />
                                        ) : (
                                            <span className={styles['field-value']}>{profile.phone || 'No especificado'}</span>
                                        )}
                                    </section>
                                </section>

                                <section className={styles['form-group']}>
                                    <label>Club</label>
                                    <section className={styles['form-field']}>
                                        {isEditing ? (
                                            <input
                                                type="text"
                                                className={styles['field-input']}
                                                placeholder="Nombre de tu club"
                                                maxLength={150}
                                                value={form.club}
                                                onChange={(e) => setForm((f) => ({ ...f, club: e.target.value }))}
                                            />
                                        ) : (
                                            <span className={styles['field-value']}>{profile.club || 'No especificado'}</span>
                                        )}
                                    </section>
                                </section>

                                <section className={styles['form-group']}>
                                    <label>Años de experiencia</label>
                                    <section className={styles['form-field']}>
                                        {isEditing ? (
                                            <input
                                                type="number"
                                                min={0}
                                                max={80}
                                                className={styles['field-input']}
                                                placeholder="Ej: 5"
                                                value={form.experience}
                                                onChange={(e) => setForm((f) => ({ ...f, experience: e.target.value }))}
                                            />
                                        ) : (
                                            <span className={styles['field-value']}>
                                                {profile.experience !== ''
                                                    ? `${profile.experience} ${Number(profile.experience) === 1 ? 'año' : 'años'}`
                                                    : 'No especificado'}
                                            </span>
                                        )}
                                    </section>
                                </section>

                                <section className={styles['form-group']}>
                                    <label>Nivel</label>
                                    <section className={styles['form-field']}>
                                        {isEditing ? (
                                            <select
                                                className={styles['field-input']}
                                                value={form.level}
                                                onChange={(e) => setForm((f) => ({ ...f, level: e.target.value }))}
                                            >
                                                {NIVELES.map((o) => (
                                                    <option key={o.value} value={o.value}>
                                                        {o.label}
                                                    </option>
                                                ))}
                                            </select>
                                        ) : (
                                            <span className={styles['field-value']}>{etiquetaNivel(profile.level)}</span>
                                        )}
                                    </section>
                                </section>

                                {isEditing && (
                                    <footer className={styles['card-actions']}>
                                        <button
                                            type="button"
                                            className={styles['btn-save']}
                                            disabled={guardando}
                                            onClick={saveProfile}
                                        >
                                            <FaCheck /> {guardando ? 'Guardando…' : 'Guardar cambios'}
                                        </button>
                                        <button
                                            type="button"
                                            className={styles['btn-cancel']}
                                            disabled={guardando}
                                            onClick={cancelEdit}
                                        >
                                            <FaXmark /> Cancelar
                                        </button>
                                    </footer>
                                )}
                            </article>

                            {/* Achievements */}
                            <article className={styles['achievements-card']}>
                                <header className={styles['card-header']}>
                                    <h3 className={styles['card-title']}>
                                        <FaTrophy /> Logros recientes
                                    </h3>
                                </header>
                                <section className={styles['achievement-list']}>
                                    {achievements.length === 0 ? (
                                        <div style={{ textAlign: 'center', color: 'var(--text-2)', padding: '20px', fontSize: '13px' }}>
                                            No hay logros registrados aún
                                        </div>
                                    ) : (
                                        achievements.map((a) => (
                                            <div key={a.id} className={styles['achievement-item']}>
                                                <div className={styles['achievement-icon']}>{a.icon}</div>
                                                <div className={styles['achievement-content']}>
                                                    <div className={styles['achievement-title']}>{a.title}</div>
                                                    <div className={styles['achievement-desc']}>{a.description}</div>
                                                </div>
                                                <button
                                                    type="button"
                                                    className={styles['delete-achievement']}
                                                    disabled={eliminandoId === a.id}
                                                    aria-label={`Eliminar logro ${a.title}`}
                                                    onClick={() => deleteAchievement(a.id)}
                                                >
                                                    <FaTrash />
                                                </button>
                                            </div>
                                        ))
                                    )}
                                </section>
                                <button
                                    type="button"
                                    className={styles['btn-add-achievement']}
                                    onClick={() => {
                                        setNewA({ title: '', description: '', icon: '🏆' });
                                        setModal(true);
                                    }}
                                >
                                    <FaPlus /> Añadir logro
                                </button>
                            </article>
                        </section>
                    </>
                )}
            </article>

            {/* Modal */}
            {modal && (
                <aside
                    className={`${styles['modal-overlay']} ${styles.open}`}
                    onClick={(e) => e.target === e.currentTarget && !guardandoLogro && setModal(false)}
                >
                    <form className={styles['modal-content']} onSubmit={addAchievement}>
                        <header className={styles['modal-header']}>
                            <h3>Nuevo logro</h3>
                            <button
                                type="button"
                                className={styles['modal-close']}
                                disabled={guardandoLogro}
                                onClick={() => setModal(false)}
                                aria-label="Cerrar modal"
                            >
                                <FaXmark />
                            </button>
                        </header>
                        <section className={styles['modal-body']}>
                            {[
                                ['Título del logro', 'title', 'text', 'Ej: Campeón invicto', 120],
                                ['Descripción', 'description', 'text', 'Ej: Liga Departamental 2025', 240],
                                ['Icono (emoji)', 'icon', 'text', 'Ej: 🏆', 4],
                            ].map(([label, key, type, ph, maxLen]) => (
                                <section key={key} className={styles['form-group']}>
                                    <label>{label}</label>
                                    <input
                                        type={type}
                                        className={styles['form-input']}
                                        placeholder={ph}
                                        value={newA[key]}
                                        onChange={(e) => setNewA((a) => ({ ...a, [key]: e.target.value }))}
                                        maxLength={maxLen}
                                    />
                                </section>
                            ))}
                        </section>
                        <footer className={styles['modal-footer']}>
                            <button
                                type="button"
                                className={styles['btn-cancel-modal']}
                                disabled={guardandoLogro}
                                onClick={() => setModal(false)}
                            >
                                Cancelar
                            </button>
                            <button
                                type="submit"
                                className={styles['btn-save-modal']}
                                disabled={guardandoLogro}
                            >
                                {guardandoLogro ? 'Guardando…' : 'Guardar logro'}
                            </button>
                        </footer>
                    </form>
                </aside>
            )}

            {/* Toast */}
            <article className={`${styles.toast} ${toast.show ? styles.show : ''}`}>
                <FaCircleCheck style={{ fontSize: '16px', color: '#22c55e' }} />
                <span>{toast.msg}</span>
            </article>
        </div>
    );
}
