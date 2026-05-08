import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../AuthContext'
import '../App.css'

interface AppLayoutProps {
  children: ReactNode
}

export function AppLayout({ children }: AppLayoutProps) {
  const { user, logout } = useAuth()
  const location = useLocation()
  const path = location.pathname

  const linkStyle = (match: string) =>
    path === match ? ({ color: 'var(--blue)' } as const) : undefined

  return (
    <div className="page-root">
      <header className="topbar no-print">
        <Link to="/" className="topbar-logo">
          PILS
        </Link>
        <nav className="topbar-nav">
          <Link to="/" className="topbar-link" style={linkStyle('/')}>
            календарь
          </Link>
          <Link to="/reminders" className="topbar-link" style={linkStyle('/reminders')}>
            список
          </Link>
          <Link to="/drug-info" className="topbar-link" style={linkStyle('/drug-info')}>
            Справка
          </Link>
          <Link to="/settings" className="topbar-link" style={linkStyle('/settings')}>
            настройки
          </Link>
        </nav>
        <div className="topbar-right">
          {user && (
            <>
              <span style={{ fontSize: 14, color: 'var(--text-muted)' }}>{user.email}</span>
              <button type="button" className="topbar-logout" onClick={() => void logout()}>
                Выйти
              </button>
            </>
          )}
        </div>
      </header>
      {children}
    </div>
  )
}
