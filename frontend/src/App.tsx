import { useState, useMemo } from 'react'
import './App.css'
import { AppLayout } from './components/AppLayout'
import { Seo } from './components/Seo'
import { useAuth } from './AuthContext'
import { useReminders } from './useReminders'
import type { Reminder } from './types'

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']

const INTAKE_OPTIONS = [
  { value: '', label: '—' },
  { value: 'до еды', label: 'До еды' },
  { value: 'после еды', label: 'После еды' },
  { value: 'во время еды', label: 'Во время еды' },
]

const REMINDER_OPTIONS = [
  { value: 'за 15 мин', label: 'За 15 мин' },
  { value: 'за 30 мин', label: 'За 30 мин' },
  { value: 'за час', label: 'За час' },
]

const PERIODICITY_OPTIONS = [
  { value: 'daily' as const, label: 'Каждый день' },
  { value: 'every_2_days' as const, label: 'Через день' },
  { value: 'every_3_days' as const, label: 'Раз в 3 дня' },
]

const MAX_VISIBLE_IN_CELL = 2

function getMonthCells(year: number, month: number): { date: string; day: number; empty: boolean }[] {
  const first = new Date(year, month - 1, 1)
  const last = new Date(year, month - 1 + 1, 0)
  const startOffset = (first.getDay() + 6) % 7
  const daysInMonth = last.getDate()
  const rows = Math.ceil((startOffset + daysInMonth) / 7)
  const result: { date: string; day: number; empty: boolean }[] = []
  for (let i = 0; i < startOffset; i++) result.push({ date: '', day: 0, empty: true })
  for (let d = 1; d <= daysInMonth; d++) {
    result.push({
      date: `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
      day: d,
      empty: false,
    })
  }
  while (result.length < rows * 7) result.push({ date: '', day: 0, empty: true })
  return result
}

export default function App() {
  const { user } = useAuth()
  const [current, setCurrent] = useState(() => {
    const now = new Date()
    return { year: now.getFullYear(), month: now.getMonth() + 1 }
  })
  const { reminders, create, remove, updateStatus, loading, error } = useReminders()

  const [form, setForm] = useState({
    name: '',
    dosage: '',
    intake: '',
    startDate: new Date().toISOString().split('T')[0],
    endDate: '',
    periodicity: 'daily' as 'daily' | 'every_2_days' | 'every_3_days',
    time: '08:00',
    reminder: 'за 15 мин',
  })
  const [printOpen, setPrintOpen] = useState(false)
  const [modalReminder, setModalReminder] = useState<Reminder | null>(null)
  const [dayModalDate, setDayModalDate] = useState<string | null>(null)

  const monthLabel = useMemo(() => {
    return new Date(current.year, current.month - 1, 1).toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' })
  }, [current.year, current.month])

  const monthCells = useMemo(() => getMonthCells(current.year, current.month), [current.year, current.month])

  const remindersByDate = useMemo(() => {
    const map: Record<string, Reminder[]> = {}
    for (const r of reminders) {
      const d = r.date
      if (!map[d]) map[d] = []
      map[d].push(r)
    }
    return map
  }, [reminders])

  const handlePrevMonth = () => {
    if (current.month === 1) setCurrent({ year: current.year - 1, month: 12 })
    else setCurrent({ year: current.year, month: current.month - 1 })
  }
  const handleNextMonth = () => {
    if (current.month === 12) setCurrent({ year: current.year + 1, month: 1 })
    else setCurrent({ year: current.year, month: current.month + 1 })
  }

  const handleAdd = () => {
    const trimmed = form.name.trim()
    if (!trimmed) return
    const end = form.endDate || form.startDate
    create({
      name: trimmed,
      date: form.startDate,
      endDate: end !== form.startDate ? end : undefined,
      periodicity: form.periodicity,
      time: form.time,
      dosage: form.dosage || undefined,
      intake: form.intake || undefined,
      reminder: form.reminder || undefined,
    })
    setForm({
      name: '',
      dosage: '',
      intake: '',
      startDate: new Date().toISOString().split('T')[0],
      endDate: '',
      periodicity: 'daily',
      time: '08:00',
      reminder: 'за 15 мин',
    })
  }

  return (
    <AppLayout>
      <Seo
        title="Календарь напоминаний — PILS"
        description="Личный календарь приёма лекарств в PILS. Не индексируйте личные данные."
        canonicalUrl="http://localhost:5173/"
        noindex
      />
      <main className="app-main-shell no-print">
        <div className="calendar-layout">
          <div className="calendar-header-row">
            <div className="calendar-month-control">
              <button type="button" className="month-arrow" onClick={handlePrevMonth} aria-label="Назад">
                ←
              </button>
              <span style={{ textTransform: 'capitalize' }}>{monthLabel}</span>
              <button type="button" className="month-arrow" onClick={handleNextMonth} aria-label="Вперёд">
                →
              </button>
            </div>
            <button type="button" className="btn btn-primary" onClick={() => setPrintOpen(true)}>
              Список лекарств / печать
            </button>
          </div>

          <div className="calendar-main-with-sidebar">
            <div>
              <div className="calendar-grid" style={{ gridTemplateRows: 'auto repeat(6, 80px)' }}>
                {WEEKDAYS.map(w => (
                  <div key={w} style={{ padding: 8, borderBottom: '1px solid var(--border-subtle)', fontSize: 12, color: 'var(--text-muted)' }}>
                    {w}
                  </div>
                ))}
                {monthCells.map((cell, idx) => {
                  const dayList = remindersByDate[cell.date] || []
                  const visible = dayList.slice(0, MAX_VISIBLE_IN_CELL)
                  const rest = dayList.length - MAX_VISIBLE_IN_CELL
                  return (
                    <div
                      key={idx}
                      className="calendar-cell"
                      style={cell.empty ? { cursor: 'default', background: 'var(--bg-main)' } : undefined}
                    >
                      {!cell.empty && (
                        <>
                          <span className="calendar-day-number">{cell.day}</span>
                          <div className="calendar-events-container">
                            {visible.map(r => (
                              <button
                                key={r.id}
                                type="button"
                                className={`calendar-event ${r.status === 'taken' ? 'calendar-event--taken' : ''}`}
                                onClick={e => { e.stopPropagation(); setModalReminder(r) }}
                              >
                                {r.name} {r.time}
                              </button>
                            ))}
                            {rest > 0 && (
                              <button
                                type="button"
                                className="calendar-event-more"
                                onClick={e => { e.stopPropagation(); setDayModalDate(cell.date) }}
                              >
                                ⋯ {dayList.length}
                              </button>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  )
                })}
              </div>
              {loading && <p style={{ marginTop: 8, color: 'var(--text-muted)' }}>Загрузка...</p>}
              {error && <p style={{ marginTop: 8, color: '#ff6b6b' }}>{error}</p>}
            </div>

            <aside className="calendar-sidebar">
              <h2 className="sidebar-title">Добавить лекарство</h2>
              <div className="sidebar-form">
                <div className="sidebar-field">
                  <label>Название лекарства</label>
                  <input
                    value={form.name}
                    onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                    placeholder="Название"
                  />
                </div>
                <div className="sidebar-field">
                  <label>Дозировка</label>
                  <input
                    value={form.dosage}
                    onChange={e => setForm(f => ({ ...f, dosage: e.target.value }))}
                    placeholder="0.5 мг / 100 мл"
                  />
                </div>
                <div className="sidebar-field">
                  <label>Приём</label>
                  <select value={form.intake} onChange={e => setForm(f => ({ ...f, intake: e.target.value }))}>
                    {INTAKE_OPTIONS.map(o => (
                      <option key={o.value || 'x'} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </div>
                <div className="sidebar-field">
                  <label>Начало приёма</label>
                  <input
                    type="date"
                    value={form.startDate}
                    onChange={e => setForm(f => ({ ...f, startDate: e.target.value }))}
                  />
                </div>
                <div className="sidebar-field">
                  <label>Конец приёма</label>
                  <input
                    type="date"
                    value={form.endDate}
                    onChange={e => setForm(f => ({ ...f, endDate: e.target.value }))}
                  />
                </div>
                <div className="sidebar-field">
                  <label>Периодичность</label>
                  <select value={form.periodicity} onChange={e => setForm(f => ({ ...f, periodicity: e.target.value as typeof form.periodicity }))}>
                    {PERIODICITY_OPTIONS.map(o => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </div>
                <div className="sidebar-field">
                  <label>Время приёма</label>
                  <input
                    type="time"
                    value={form.time}
                    onChange={e => setForm(f => ({ ...f, time: e.target.value }))}
                  />
                </div>
                <div className="sidebar-field">
                  <label>Напоминание за</label>
                  <select value={form.reminder} onChange={e => setForm(f => ({ ...f, reminder: e.target.value }))}>
                    {REMINDER_OPTIONS.map(o => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ marginTop: 8, alignSelf: 'center' }}
                  onClick={handleAdd}
                  disabled={!form.name.trim()}
                >
                  Добавить
                </button>
              </div>
            </aside>
          </div>
        </div>
      </main>

      {dayModalDate && (
        <div className="modal-overlay" onClick={() => setDayModalDate(null)}>
          <div className="modal-card" onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 className="modal-title">Лекарства за {new Date(dayModalDate + 'T12:00').toLocaleDateString('ru-RU')}</h3>
              <button type="button" className="modal-close" onClick={() => setDayModalDate(null)}>×</button>
            </div>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {(remindersByDate[dayModalDate] || []).map(r => (
                <li key={r.id} style={{ borderBottom: '1px solid var(--border-subtle)', padding: '12px 0' }}>
                  <div style={{ fontWeight: 600 }}>{r.name} — {r.time}</div>
                  {r.dosage && <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{r.dosage}</div>}
                  <div style={{ marginTop: 8, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    <button type="button" className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: 12 }} onClick={() => updateStatus(r.id, r.status === 'taken' ? 'pending' : 'taken')}>
                      {r.status === 'taken' ? 'Отменить принято' : 'Отметить принято'}
                    </button>
                    <button type="button" className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: 12, color: '#f87171' }} onClick={() => { remove(r.id); if ((remindersByDate[dayModalDate] || []).length <= 1) setDayModalDate(null); }}>
                      Удалить
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {modalReminder && (
        <div className="modal-overlay" onClick={() => setModalReminder(null)}>
          <div className="modal-card" onClick={e => e.stopPropagation()}>
            <button type="button" className="modal-close" onClick={() => setModalReminder(null)}>×</button>
            <h3 className="modal-title">{modalReminder.name}</h3>
            <p>Дата: {modalReminder.date}</p>
            <p>Время: {modalReminder.time}</p>
            {modalReminder.dosage && <p>Дозировка: {modalReminder.dosage}</p>}
            {modalReminder.intake && <p>Приём: {modalReminder.intake}</p>}
            <div style={{ marginTop: 16, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button type="button" className="btn btn-secondary" onClick={() => updateStatus(modalReminder.id, modalReminder.status === 'taken' ? 'pending' : 'taken')}>
                {modalReminder.status === 'taken' ? 'Отменить принято' : 'Отметить принято'}
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => { remove(modalReminder.id); setModalReminder(null); }}>
                Удалить
              </button>
              <button type="button" className="btn btn-primary" onClick={() => setModalReminder(null)}>Закрыть</button>
            </div>
          </div>
        </div>
      )}

      {printOpen && (
        <div className="modal-overlay" onClick={() => setPrintOpen(false)}>
          <div className="modal-card" onClick={e => e.stopPropagation()} style={{ maxWidth: 560 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 className="modal-title">Список лекарств</h3>
              <button type="button" className="modal-close" onClick={() => setPrintOpen(false)}>×</button>
            </div>
            <p className="no-print" style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 12 }}>
              При печати (Ctrl+P) отображается только email и список.
            </p>
            <div
              className="print-only-content"
              id="print-content"
              style={{ border: '1px solid var(--border-subtle)', borderRadius: 8 }}
            >
              {user?.email ?? ''}
              {'\n\n'}
              Список лекарств:
              {reminders.length === 0
                ? '\n  (нет добавленных лекарств)'
                : reminders.map((r, i) => `\n${i + 1}. ${r.name}${r.dosage ? `, ${r.dosage}` : ''} — ${r.time}${r.intake ? `. ${r.intake}` : ''}. Начало: ${r.date}.`).join('')}
            </div>
            <div className="no-print" style={{ marginTop: 16, display: 'flex', gap: 8 }}>
              <button type="button" className="btn btn-primary" onClick={() => window.print()}>Печать PDF</button>
              <button type="button" className="btn btn-secondary" onClick={() => setPrintOpen(false)}>Закрыть</button>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  )
}
