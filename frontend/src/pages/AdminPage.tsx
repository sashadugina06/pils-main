import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../AuthContext'

interface UserRow {
  id: number
  email: string
  role: string
}

export function AdminPage() {
  const { user } = useAuth()
  const [users, setUsers] = useState<UserRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [updatingId, setUpdatingId] = useState<number | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    api
      .getUsers()
      .then(data => {
        if (!cancelled) setUsers(data)
      })
      .catch(e => {
        if (!cancelled) setError(e.message ?? 'Ошибка загрузки пользователей')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const handleRoleChange = (targetUser: UserRow, newRole: string) => {
    if (newRole === targetUser.role) return
    setUpdatingId(targetUser.id)
    setError(null)
    api
      .setUserRole(targetUser.id, newRole)
      .then(updated => {
        setUsers(prev =>
          prev.map(u => (u.id === updated.id ? { ...u, role: updated.role } : u))
        )
      })
      .catch(e => {
        setError(e.message ?? 'Ошибка изменения роли')
      })
      .finally(() => setUpdatingId(null))
  }

  return (
    <div style={{ padding: 40 }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <h1>Управление пользователями</h1>
        <nav style={{ display: 'flex', gap: 12 }}>
          <Link to="/">Напоминания</Link>
          {user?.role === 'admin' && <Link to="/admin">Пользователи</Link>}
        </nav>
      </header>

      {loading && <p>Загрузка...</p>}
      {error && <p style={{ color: 'red' }}>{error}</p>}

      {!loading && (
        <table style={{ borderCollapse: 'collapse', width: '100%', maxWidth: 500 }}>
          <thead>
            <tr>
              <th style={{ textAlign: 'left', borderBottom: '1px solid #ccc', padding: 8 }}>ID</th>
              <th style={{ textAlign: 'left', borderBottom: '1px solid #ccc', padding: 8 }}>Email</th>
              <th style={{ textAlign: 'left', borderBottom: '1px solid #ccc', padding: 8 }}>Роль</th>
              <th style={{ textAlign: 'left', borderBottom: '1px solid #ccc', padding: 8 }}>Действия</th>
            </tr>
          </thead>
          <tbody>
            {users.map(u => (
              <tr key={u.id}>
                <td style={{ borderBottom: '1px solid #eee', padding: 8 }}>{u.id}</td>
                <td style={{ borderBottom: '1px solid #eee', padding: 8 }}>{u.email}</td>
                <td style={{ borderBottom: '1px solid #eee', padding: 8 }}>{u.role}</td>
                <td style={{ borderBottom: '1px solid #eee', padding: 8 }}>
                  <select
                    value={u.role}
                    disabled={updatingId === u.id || u.id === user?.id}
                    onChange={e => handleRoleChange(u, e.target.value)}
                  >
                    <option value="user">user</option>
                    <option value="admin">admin</option>
                  </select>
                  {u.id === user?.id && <span style={{ marginLeft: 8, color: '#666' }}>(вы)</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
