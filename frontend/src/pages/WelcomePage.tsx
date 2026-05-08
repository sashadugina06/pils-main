import { Link } from 'react-router-dom'
import '../App.css'
import { Seo } from '../components/Seo'

export function WelcomePage() {
  return (
    <div className="welcome-page">
      <Seo
        title="PILS — трекер приёма лекарств"
        description="PILS Meds Reminder: календарь напоминаний о приёме лекарств, учёт и печать списка. Бесплатная веб-услуга для организации терапии."
        canonicalUrl="http://localhost:5173/"
        ogType="website"
      />
      <main>
        <article className="welcome-card">
          <h1 className="welcome-main-title">ДОБРО ПОЖАЛОВАТЬ</h1>
          <div className="welcome-subtitle-row">
            <p className="welcome-subtitle">трекер управления приема лекарств</p>
            <span className="welcome-logo-word">PILS</span>
          </div>
          <div className="welcome-actions">
            <Link to="/register" className="btn btn-primary">
              регистрация
            </Link>
            <Link to="/login" className="btn btn-secondary">
              вход
            </Link>
          </div>
        </article>
      </main>
    </div>
  )
}
