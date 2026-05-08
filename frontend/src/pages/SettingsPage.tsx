import { useState, useEffect, FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../AuthContext'
import { useReminders } from '../useReminders'
import { Seo } from '../components/Seo'
import '../App.css'

interface UserRow {
  id: number
  email: string
  role: string
}

export function SettingsPage() {
  const { user, logout } = useAuth()
  const location = useLocation()
  const { reminders } = useReminders()
  const [passwordForm, setPasswordForm] = useState({ current: '', new: '', confirm: '' })
  const [passwordMsg, setPasswordMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [users, setUsers] = useState<UserRow[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [updatingId, setUpdatingId] = useState<number | null>(null)

  useEffect(() => {
    if (user?.role !== 'admin') return
    let cancelled = false
    setLoading(true)
    api.getUsers()
      .then(data => { if (!cancelled) setUsers(data) })
      .catch(e => {
        if (cancelled) return
        const m = e instanceof Error ? e.message : String(e)
        if (m.includes('Недостаточно прав')) setError('Недостаточно прав (нужна роль admin).')
        else if (m.includes('токен') || m.includes('401')) setError('Сессия недействительна. Обновите страницу или войдите снова.')
        else setError(m || 'Ошибка загрузки')
      })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [user?.role])

  useEffect(() => {
    if (location.hash === '#admin-users') {
      document.getElementById('admin-users')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [location.hash])

  const handlePasswordSubmit = (e: FormEvent) => {
    e.preventDefault()
    setPasswordMsg(null)
    if (passwordForm.new !== passwordForm.confirm) {
      setPasswordMsg({ ok: false, text: 'Новый пароль и подтверждение не совпадают' })
      return
    }
    if (passwordForm.new.length < 1) {
      setPasswordMsg({ ok: false, text: 'Введите новый пароль' })
      return
    }
    api.changePassword(passwordForm.current, passwordForm.new)
      .then(() => {
        setPasswordMsg({ ok: true, text: 'Пароль изменён' })
        setPasswordForm({ current: '', new: '', confirm: '' })
      })
      .catch(e => setPasswordMsg({ ok: false, text: e.message ?? 'Ошибка смены пароля' }))
  }

  const handleRoleChange = (targetUser: UserRow, newRole: string) => {
    if (newRole === targetUser.role) return
    setUpdatingId(targetUser.id)
    setError(null)
    api.setUserRole(targetUser.id, newRole)
      .then(updated => setUsers(prev => prev.map(u => u.id === updated.id ? { ...u, role: updated.role } : u)))
      .catch(e => setError(e.message ?? 'Ошибка изменения роли'))
      .finally(() => setUpdatingId(null))
  }

  const handleDeleteUser = (targetUser: UserRow) => {
    if (!window.confirm(`Удалить пользователя ${targetUser.email}?`)) return
    setError(null)
    api.deleteUser(targetUser.id)
      .then(() => setUsers(prev => prev.filter(u => u.id !== targetUser.id)))
      .catch(e => setError(e.message ?? 'Ошибка удаления'))
  }

  const canChangeRoleOf = (targetId: number) => {
    if (targetId === 1) return user?.id === 1
    return true
  }
  const canDeleteUser = (targetUser: UserRow) => {
    if (targetUser.id === user?.id) return false
    if (targetUser.role === 'admin') return user?.id === 1
    return user?.role === 'admin'
  }

  return (
    <div className="page-root">
      <Seo
        title="Настройки — PILS"
        description="Настройки профиля PILS Meds Reminder."
        canonicalUrl="http://localhost:5173/settings"
        noindex
      />
      <header className="topbar">
        <Link to="/" className="topbar-logo">PILS</Link>
        <nav className="topbar-nav">
          <Link to="/" className="topbar-link" style={location.pathname === '/' ? { color: 'var(--blue)' } : undefined}>календарь</Link>
          <Link to="/reminders" className="topbar-link" style={location.pathname === '/reminders' ? { color: 'var(--blue)' } : undefined}>список</Link>
          <Link to="/drug-info" className="topbar-link" style={location.pathname === '/drug-info' ? { color: 'var(--blue)' } : undefined}>Справка</Link>
          <Link to="/settings" className="topbar-link" style={location.pathname === '/settings' ? { color: 'var(--blue)' } : undefined}>настройки</Link>
        </nav>
        <div className="topbar-right">
          {user && (
            <>
              <span style={{ fontSize: 14, color: 'var(--text-muted)' }}>{user.email}</span>
              <button type="button" className="topbar-logout" onClick={() => void logout()}>Выйти</button>
            </>
          )}
        </div>
      </header>

      <main className="app-main-shell">
        <h1 style={{ marginBottom: 24 }}>Настройки</h1>

        <section className="settings-section">
          <h2 className="settings-section-title">Сменить пароль</h2>
          <form onSubmit={handlePasswordSubmit} className="settings-form">
            <div className="auth-field">
              <label>Текущий пароль</label>
              <input type="password" value={passwordForm.current} onChange={e => setPasswordForm(f => ({ ...f, current: e.target.value }))} required />
            </div>
            <div className="auth-field">
              <label>Новый пароль</label>
              <input type="password" value={passwordForm.new} onChange={e => setPasswordForm(f => ({ ...f, new: e.target.value }))} required />
            </div>
            <div className="auth-field">
              <label>Повторите новый пароль</label>
              <input type="password" value={passwordForm.confirm} onChange={e => setPasswordForm(f => ({ ...f, confirm: e.target.value }))} required />
            </div>
            {passwordMsg && <p style={{ color: passwordMsg.ok ? '#10b981' : '#f87171', fontSize: 14 }}>{passwordMsg.text}</p>}
            <button type="submit" className="btn btn-primary">Сохранить пароль</button>
          </form>
        </section>

        <section className="settings-section">
          <h2 className="settings-section-title">Список лекарств</h2>
          <p style={{ color: 'var(--text-muted)', marginBottom: 12 }}>Всего: {reminders.length}</p>
          <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {reminders.length === 0 && <li style={{ color: 'var(--text-muted)' }}>Нет добавленных лекарств</li>}
            {reminders.slice(0, 20).map(r => (
              <li key={r.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--border-subtle)' }}>
                {r.name} — {r.time} ({r.date}) {r.dosage && `, ${r.dosage}`}
              </li>
            ))}
            {reminders.length > 20 && <li style={{ color: 'var(--text-muted)', marginTop: 8 }}>… и ещё {reminders.length - 20}</li>}
          </ul>
          <Link to="/" className="btn btn-secondary" style={{ marginTop: 12, display: 'inline-block' }}>Открыть календарь</Link>
        </section>

        {user?.role === 'admin' && (
          <section className="settings-section" id="admin-users">
            <h2 className="settings-section-title">Управление пользователями</h2>
            {loading && <p style={{ color: 'var(--text-muted)' }}>Загрузка...</p>}
            {error && <p style={{ color: '#f87171' }}>{error}</p>}
            {!loading && (
              <div className="settings-table-wrap">
                <table className="settings-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Email</th>
                      <th>Роль</th>
                      <th>Действия</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map(u => (
                      <tr key={u.id}>
                        <td>{u.id}</td>
                        <td>{u.email}</td>
                        <td>
                          <select
                            value={u.role}
                            disabled={updatingId === u.id || u.id === user?.id || !canChangeRoleOf(u.id)}
                            onChange={e => handleRoleChange(u, e.target.value)}
                            className="settings-select"
                          >
                            <option value="user">user</option>
                            <option value="admin">admin</option>
                          </select>
                          {u.id === user?.id && <span style={{ marginLeft: 8, color: 'var(--text-muted)', fontSize: 12 }}>(вы)</span>}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-secondary"
                            style={{ padding: '6px 12px', fontSize: 12, color: '#f87171' }}
                            disabled={!canDeleteUser(u)}
                            title={
                              u.id === user?.id
                                ? 'Нельзя удалить себя'
                                : u.role === 'admin' && user?.id !== 1
                                  ? 'Удалять администраторов может только супер-админ (ID 1)'
                                  : undefined
                            }
                            onClick={() => handleDeleteUser(u)}
                          >
                            Удалить
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  )
}
