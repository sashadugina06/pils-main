import { useState, FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../AuthContext'
import { Seo } from '../components/Seo'
import '../App.css'

export function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const navigate = useNavigate()
  const { login } = useAuth()

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    login(email, password)
      .then(() => navigate('/'))
      .catch(err => setError(err.message ?? 'Ошибка входа'))
      .finally(() => setLoading(false))
  }

  return (
    <div className="page-root">
      <Seo
        title="Вход — PILS Meds Reminder"
        description="Вход в PILS: трекер приёма лекарств и календарь напоминаний."
        canonicalUrl="http://localhost:5173/login"
        ogType="website"
      />
      <main className="auth-main">
        <div className="auth-card">
          <h1 className="auth-title">Вход</h1>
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
            {error && <p className="auth-error">{error}</p>}
            <button type="submit" className="btn btn-primary auth-submit" disabled={!email || !password || loading}>
              {loading ? 'Входим...' : 'Вход'}
            </button>
          </form>
          <p className="auth-alt-link">
            <Link to="/register">Регистрация</Link>
          </p>
        </div>
      </main>
    </div>
  )
}
