import { FormEvent, useState } from 'react'
import '../App.css'
import { AppLayout } from '../components/AppLayout'
import { Seo } from '../components/Seo'
import { fetchDrugInfo, type DrugInfoDTO } from '../services/api'

const MAX_TEXT = 2000
const CYRILLIC_RE = /[а-яёА-ЯЁ]/

function clip(s: string, n: number) {
  if (s.length <= n) return s
  return `${s.slice(0, n)}…`
}

export function DrugInfoPage() {
  const [q, setQ] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<DrugInfoDTO | null>(null)
  const [fetchError, setFetchError] = useState<string | null>(null)

  const showCyrillicHint = CYRILLIC_RE.test(q)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const query = q.trim()
    if (query.length < 2) return
    setLoading(true)
    setFetchError(null)
    setResult(null)
    try {
      const data = await fetchDrugInfo(query)
      setResult(data)
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      if (msg.includes('401') || msg.toLowerCase().includes('токен') || msg.toLowerCase().includes('unauthorized')) {
        setFetchError('Сессия недействительна. Войдите снова.')
      } else {
        setFetchError(msg || 'Не удалось выполнить запрос. Попробуйте позже.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <AppLayout>
      <Seo
        title="Справка по препарату — PILS"
        description="Поиск справочной информации о препаратах через открытый API openFDA."
        canonicalUrl="http://localhost:5173/drug-info"
        noindex
      />
      <main className="app-main-shell" style={{ maxWidth: 720, margin: '0 auto', padding: '24px 20px 48px' }}>
        <article className="welcome-card" style={{ maxWidth: '100%', alignItems: 'stretch', textAlign: 'left' }}>
          <h1 className="welcome-main-title" style={{ textAlign: 'center', marginBottom: 8 }}>
            Справка по препарату
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 14, marginBottom: 12, lineHeight: 1.5 }}>
            Справочная информация предоставляется на основе открытого API openFDA и не заменяет консультацию врача.
          </p>
          <p
            style={{
              color: 'var(--text-muted)',
              fontSize: 13,
              marginBottom: 20,
              lineHeight: 1.5,
              borderLeft: '3px solid var(--blue)',
              paddingLeft: 12,
            }}
          >
            Информация является справочной. Перед применением препарата необходимо проконсультироваться со специалистом.
          </p>

          <section aria-label="Поиск">
            <form onSubmit={e => void onSubmit(e)} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <label className="sidebar-field" style={{ width: '100%' }}>
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Название препарата</span>
                <input
                  value={q}
                  onChange={e => setQ(e.target.value)}
                  placeholder="например aspirin, ibuprofen"
                  autoComplete="off"
                />
              </label>
              {showCyrillicHint && (
                <p style={{ margin: 0, fontSize: 12, color: 'var(--text-muted)' }}>
                  openFDA лучше ищет по английским названиям препаратов.
                </p>
              )}
              <button type="submit" className="btn btn-primary" disabled={q.trim().length < 2 || loading}>
                {loading ? 'Ищем препарат...' : 'Найти'}
              </button>
            </form>
          </section>

          {loading && (
            <p style={{ marginTop: 20, fontSize: 14, color: 'var(--text-muted)' }}>Ищем препарат...</p>
          )}

          {fetchError && (
            <section style={{ marginTop: 20 }}>
              <h2 className="auth-title" style={{ fontSize: 18, color: '#f87171' }}>
                Ошибка
              </h2>
              <p style={{ fontSize: 14, color: 'var(--text-muted)' }}>{fetchError}</p>
            </section>
          )}

          {!loading && result && !result.found && !result.error && (
            <section style={{ marginTop: 20 }}>
              <h2 className="auth-title" style={{ fontSize: 18 }}>
                Препарат не найден
              </h2>
              <p style={{ fontSize: 14, color: 'var(--text-muted)' }}>Уточните название или попробуйте написание на английском.</p>
            </section>
          )}

          {!loading && result?.error && (
            <section style={{ marginTop: 20 }}>
              <h2 className="auth-title" style={{ fontSize: 18, color: '#fbbf24' }}>
                Сервис справки
              </h2>
              <p style={{ fontSize: 14, color: 'var(--text-muted)' }}>{result.error}</p>
            </section>
          )}

          {!loading && result?.found && (
            <section style={{ marginTop: 24 }}>
              <h2 className="auth-title" style={{ fontSize: 18, marginBottom: 12 }}>
                Результат
              </h2>
              <div
                style={{
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 10,
                  padding: 16,
                  background: 'var(--bg-card)',
                  fontSize: 14,
                }}
              >
                {result.name ? <h3 style={{ margin: '0 0 8px', fontSize: 16 }}>{result.name}</h3> : null}
                {result.brandNames?.length ? (
                  <p style={{ margin: '8px 0', color: 'var(--text-muted)' }}>
                    <strong>Торговые названия:</strong> {result.brandNames.join(', ')}
                  </p>
                ) : null}
                {result.genericNames?.length ? (
                  <p style={{ margin: '8px 0', color: 'var(--text-muted)' }}>
                    <strong>Действующие вещества:</strong> {result.genericNames.join(', ')}
                  </p>
                ) : null}
                {result.purpose ? (
                  <p style={{ margin: '12px 0' }}>
                    <strong>Назначение:</strong> {clip(result.purpose, MAX_TEXT)}
                  </p>
                ) : null}
                {result.indications ? (
                  <p style={{ margin: '12px 0' }}>
                    <strong>Показания:</strong> {clip(result.indications, MAX_TEXT)}
                  </p>
                ) : null}
                {result.warnings ? (
                  <p style={{ margin: '12px 0', color: '#fca5a5' }}>
                    <strong>Предупреждения:</strong> {clip(result.warnings, MAX_TEXT)}
                  </p>
                ) : null}
                {result.dosage ? (
                  <p style={{ margin: '12px 0' }}>
                    <strong>Дозировка:</strong> {clip(result.dosage, MAX_TEXT)}
                  </p>
                ) : null}
                <p style={{ marginTop: 16, fontSize: 12, color: 'var(--text-muted)' }}>
                  Источник: {result.source || 'openFDA Drug Label API'}
                  {result.sourceUrl ? (
                    <>
                      {' '}
                      <a href={result.sourceUrl} target="_blank" rel="noopener noreferrer">
                        (ссылка)
                      </a>
                    </>
                  ) : null}
                </p>
              </div>
            </section>
          )}
        </article>
      </main>
    </AppLayout>
  )
}
