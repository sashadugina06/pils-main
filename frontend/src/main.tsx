import React, { Suspense, lazy } from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import './index.css'
import App from './App'
import { WelcomePage } from './pages/WelcomePage'
import { LoginPage } from './pages/LoginPage'
import { RegisterPage } from './pages/RegisterPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { AuthProvider, useAuth } from './AuthContext'

const SettingsPage = lazy(async () => {
  const m = await import('./pages/SettingsPage')
  return { default: m.SettingsPage }
})
const RemindersListPage = lazy(async () => {
  const m = await import('./pages/RemindersListPage')
  return { default: m.RemindersListPage }
})
const DrugInfoPage = lazy(async () => {
  const m = await import('./pages/DrugInfoPage')
  return { default: m.DrugInfoPage }
})

function PageLoader() {
  return (
    <div className="page-root" style={{ padding: 40, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      Загрузка страницы...
    </div>
  )
}

function HomeOrApp() {
  const { user, loading } = useAuth()
  if (loading) {
    return (
      <div className="page-root" style={{ padding: 40, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        Проверка авторизации...
      </div>
    )
  }
  if (!user) return <WelcomePage />
  return <App />
}

function PrivateRoute({ children }: { children: React.ReactElement }) {
  const { user, loading } = useAuth()
  if (loading) {
    return (
      <div className="page-root" style={{ padding: 40, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        Проверка авторизации...
      </div>
    )
  }
  if (!user) return <Navigate to="/login" replace />
  return children
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<HomeOrApp />} />
          <Route
            path="/settings"
            element={
              <PrivateRoute>
                <Suspense fallback={<PageLoader />}>
                  <SettingsPage />
                </Suspense>
              </PrivateRoute>
            }
          />
          <Route
            path="/reminders"
            element={
              <PrivateRoute>
                <Suspense fallback={<PageLoader />}>
                  <RemindersListPage />
                </Suspense>
              </PrivateRoute>
            }
          />
          <Route
            path="/drug-info"
            element={
              <PrivateRoute>
                <Suspense fallback={<PageLoader />}>
                  <DrugInfoPage />
                </Suspense>
              </PrivateRoute>
            }
          />
          <Route path="/admin" element={<Navigate to="/settings" replace />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  </React.StrictMode>,
)
