import { useState, FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../AuthContext'
import { Seo } from '../components/Seo'
import '../App.css'

export function RegisterPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const navigate = useNavigate()
  const { register } = useAuth()

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (password !== confirm) {
      setError('Пароли не совпадают')
      return
    }
    setError(null)
    setLoading(true)
    register(email, password)
      .then(() => navigate('/'))
      .catch(err => {
        const msg = err?.message ?? 'Ошибка регистрации'
        setError(msg)
      })
      .finally(() => setLoading(false))
  }

  return (
    <div className="page-root">
      <Seo
        title="Регистрация — PILS Meds Reminder"
        description="Создайте аккаунт PILS для напоминаний о приёме лекарств."
        canonicalUrl="http://localhost:5173/register"
        ogType="website"
      />
      <main className="auth-main">
        <div className="auth-card">
          <h1 className="auth-title">Регистрация</h1>
          <form onSubmit={handleSubmit} className="auth-form">
            <div className="auth-field">
              <label>логин</label>
              <input
                type="email"
                placeholder="email@example.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="auth-field">
              <label>пароль</label>
              <input
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
              />
            </div>
            <div className="auth-field">
              <label>повторить пароль</label>
              <input
                type="password"
                placeholder="••••••••"
                value={confirm}
                onChange={e => setConfirm(e.target.value)}
                required
              />
            </div>
            {error && <p className="auth-error">{error}</p>}
            <button
              type="submit"
              className="btn btn-primary auth-submit"
              disabled={!email || !password || !confirm || loading}
            >
              {loading ? 'Регистрируем...' : 'Готово'}
            </button>
          </form>
          <p className="auth-alt-link">
            Уже есть аккаунт? <Link to="/login">Войти</Link>
          </p>
        </div>
      </main>
    </div>
  )
}
