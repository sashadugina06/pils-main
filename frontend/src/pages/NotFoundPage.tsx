import { Link } from 'react-router-dom'
import '../App.css'
import { Seo } from '../components/Seo'

export function NotFoundPage() {
  return (
    <div className="page-root">
      <Seo
        title="Страница не найдена (404) — PILS"
        description="Запрошенная страница не существует в PILS Meds Reminder."
        canonicalUrl="http://localhost:5173/404"
        noindex
      />
      <main className="app-main-shell" style={{ padding: 40, maxWidth: 560, margin: '0 auto' }}>
        <h1 className="auth-title">Страница не найдена</h1>
        <p style={{ color: 'var(--text-muted)', marginBottom: 16 }}>Такой страницы не существует (ошибка 404).</p>
        <p>
          <Link to="/" className="btn btn-primary" style={{ display: 'inline-block' }}>
            На главную
          </Link>
        </p>
      </main>
    </div>
  )
}
