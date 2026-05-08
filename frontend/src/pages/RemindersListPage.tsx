import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import '../App.css'
import './RemindersListPage.css'
import { AppLayout } from '../components/AppLayout'
import { Seo } from '../components/Seo'
import { HttpError } from '../api'
import { useAuth } from '../AuthContext'
import { AttachmentList } from '../components/AttachmentList'
import { ReminderItem } from '../components/ReminderItem'
import {
  fetchReminderById,
  fetchRemindersQuery,
  patchReminder,
  type ReminderPage,
  type RemindersSortBy,
  type RemindersSortOrder,
} from '../services/api'
import type { Reminder } from '../types'

const DEFAULT_PAGE_SIZE = 20

function handleUnauthorized(invalidateSession: () => void, navigate: ReturnType<typeof useNavigate>) {
  invalidateSession()
  navigate('/login', { replace: true })
}

export function RemindersListPage() {
  const { invalidateSession } = useAuth()
  const navigate = useNavigate()

  const [draftDateFrom, setDraftDateFrom] = useState('')
  const [draftDateTo, setDraftDateTo] = useState('')
  const [draftStatus, setDraftStatus] = useState<'pending' | 'taken' | ''>('')
  const [draftIntake, setDraftIntake] = useState('')
  const [draftQ, setDraftQ] = useState('')

  const [appliedDateFrom, setAppliedDateFrom] = useState('')
  const [appliedDateTo, setAppliedDateTo] = useState('')
  const [appliedStatus, setAppliedStatus] = useState<'pending' | 'taken' | ''>('')
  const [appliedIntake, setAppliedIntake] = useState('')
  const [appliedQ, setAppliedQ] = useState('')

  const [sortBy, setSortBy] = useState<RemindersSortBy>('date')
  const [sortOrder, setSortOrder] = useState<RemindersSortOrder>('asc')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)

  const [data, setData] = useState<ReminderPage | null>(null)
  const [listLoading, setListLoading] = useState(true)
  const [listError, setListError] = useState<string | null>(null)

  const [selected, setSelected] = useState<Reminder | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState<string | null>(null)

  const [editName, setEditName] = useState('')
  const [editDate, setEditDate] = useState('')
  const [editTime, setEditTime] = useState('')
  const [editDosage, setEditDosage] = useState('')
  const [editIntake, setEditIntake] = useState('')
  const [editReminder, setEditReminder] = useState('')
  const [saveLoading, setSaveLoading] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  const [uploadBanner, setUploadBanner] = useState<string | null>(null)

  const loadList = useCallback(async () => {
    setListLoading(true)
    setListError(null)
    try {
      const res = await fetchRemindersQuery({
        date_from: appliedDateFrom || undefined,
        date_to: appliedDateTo || undefined,
        status: appliedStatus || undefined,
        intake: appliedIntake || undefined,
        q: appliedQ || undefined,
        sort_by: sortBy,
        sort_order: sortOrder,
        page,
        page_size: pageSize,
      })
      setData(res)
    } catch (e) {
      if (e instanceof HttpError) {
        if (e.status === 401) {
          handleUnauthorized(invalidateSession, navigate)
          return
        }
        setListError(e.message)
      } else {
        setListError(e instanceof Error ? e.message : String(e))
      }
    } finally {
      setListLoading(false)
    }
  }, [
    appliedDateFrom,
    appliedDateTo,
    appliedStatus,
    appliedIntake,
    appliedQ,
    sortBy,
    sortOrder,
    page,
    pageSize,
    invalidateSession,
    navigate,
  ])

  useEffect(() => {
    void loadList()
  }, [loadList])

  function applyFilters() {
    setAppliedDateFrom(draftDateFrom)
    setAppliedDateTo(draftDateTo)
    setAppliedStatus(draftStatus)
    setAppliedIntake(draftIntake)
    setAppliedQ(draftQ)
    setPage(1)
  }

  async function openDetail(r: Reminder) {
    setSelected(r)
    setDetailError(null)
    setSaveError(null)
    setUploadBanner(null)
    setDetailLoading(true)
    try {
      const full = await fetchReminderById(r.id)
      setSelected(full)
      setEditName(full.name)
      setEditDate(full.date)
      setEditTime(full.time)
      setEditDosage(full.dosage ?? '')
      setEditIntake(full.intake ?? '')
      setEditReminder(full.reminder ?? '')
    } catch (e) {
      if (e instanceof HttpError) {
        if (e.status === 401) {
          handleUnauthorized(invalidateSession, navigate)
          return
        }
        if (e.status === 404) {
          setDetailError('Напоминание не найдено.')
        } else {
          setDetailError(e.message)
        }
      } else {
        setDetailError(e instanceof Error ? e.message : String(e))
      }
    } finally {
      setDetailLoading(false)
    }
  }

  function closeDetail() {
    setSelected(null)
    setDetailError(null)
    setSaveError(null)
    setUploadBanner(null)
  }

  async function handleSaveEdit() {
    if (!selected) return
    const name = editName.trim()
    if (!name) {
      setSaveError('Укажите название.')
      return
    }
    setSaveLoading(true)
    setSaveError(null)
    try {
      const updated = await patchReminder(selected.id, {
        name,
        date: editDate,
        time: editTime,
        dosage: editDosage || undefined,
        intake: editIntake || undefined,
        reminder: editReminder || undefined,
      })
      setSelected(updated)
      void loadList()
    } catch (e) {
      if (e instanceof HttpError) {
        if (e.status === 401) {
          handleUnauthorized(invalidateSession, navigate)
          return
        }
        if (e.status === 404) {
          setSaveError('Напоминание не найдено.')
        } else {
          setSaveError(e.message)
        }
      } else {
        setSaveError(e instanceof Error ? e.message : String(e))
      }
    } finally {
      setSaveLoading(false)
    }
  }

  const onListErr = useCallback((message: string) => {
    setListError(message)
  }, [])

  const onUploadErr = useCallback((message: string) => {
    setUploadBanner(message)
  }, [])

  const onAttachmentUnauthorized = useCallback(() => {
    handleUnauthorized(invalidateSession, navigate)
  }, [invalidateSession, navigate])

  const totalPages = data?.totalPages ?? 0

  return (
    <AppLayout>
      <Seo
        title="Список напоминаний — PILS"
        description="Фильтры и список напоминаний PILS."
        canonicalUrl="http://localhost:5173/reminders"
        noindex
      />
      <main className="app-main-shell no-print reminders-list-main">
        <h1 className="reminders-list-title">Список напоминаний</h1>

        {listError && <div className="reminders-banner-error">{listError}</div>}

        <section className="reminders-filters" aria-label="Фильтры">
          <label>
            Дата с
            <input type="date" value={draftDateFrom} onChange={e => setDraftDateFrom(e.target.value)} />
          </label>
          <label>
            Дата по
            <input type="date" value={draftDateTo} onChange={e => setDraftDateTo(e.target.value)} />
          </label>
          <label>
            Статус
            <select
              value={draftStatus}
              onChange={e => setDraftStatus(e.target.value as 'pending' | 'taken' | '')}
            >
              <option value="">все</option>
              <option value="pending">ожидает</option>
              <option value="taken">принято</option>
            </select>
          </label>
          <label>
            Приём (точное совпадение)
            <input
              value={draftIntake}
              onChange={e => setDraftIntake(e.target.value)}
              placeholder="например, до еды"
            />
          </label>
          <label style={{ gridColumn: 'span 2' }}>
            Поиск по названию
            <input value={draftQ} onChange={e => setDraftQ(e.target.value)} placeholder="Название…" />
          </label>
          <div style={{ gridColumn: '1 / -1' }}>
            <button type="button" className="btn btn-primary" onClick={applyFilters}>
              Применить фильтры
            </button>
          </div>
        </section>

        <div className="reminders-sort-row">
          <label>
            Сортировка
            <select value={sortBy} onChange={e => setSortBy(e.target.value as RemindersSortBy)}>
              <option value="date">по дате</option>
              <option value="name">по названию</option>
              <option value="status">по статусу</option>
            </select>
          </label>
          <label>
            Порядок
            <select value={sortOrder} onChange={e => setSortOrder(e.target.value as RemindersSortOrder)}>
              <option value="asc">по возрастанию</option>
              <option value="desc">по убыванию</option>
            </select>
          </label>
          <label>
            На странице
            <select
              value={String(pageSize)}
              onChange={e => {
                setPageSize(Number(e.target.value))
                setPage(1)
              }}
            >
              <option value="10">10</option>
              <option value="20">20</option>
              <option value="50">50</option>
            </select>
          </label>
        </div>

        {listLoading ? (
          <p className="reminders-list-muted">Загрузка…</p>
        ) : (
          <>
            <div className="reminders-table-wrap">
              <table className="reminders-table">
                <thead>
                  <tr>
                    <th>Дата</th>
                    <th>Время</th>
                    <th>Название</th>
                    <th>Статус</th>
                    <th>Приём</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.items ?? []).map(r => (
                    <ReminderItem key={r.id} reminder={r} onOpen={row => void openDetail(row)} />
                  ))}
                </tbody>
              </table>
            </div>
            {(data?.items.length === 0) && (
              <p className="reminders-list-muted">Нет напоминаний по текущим условиям.</p>
            )}
            <div className="reminders-pagination">
              <button
                type="button"
                className="btn btn-secondary"
                disabled={page <= 1}
                onClick={() => setPage(p => Math.max(1, p - 1))}
              >
                Назад
              </button>
              <span style={{ color: 'var(--text-muted)', fontSize: 14 }}>
                Страница {page}
                {totalPages > 0 ? ` из ${totalPages}` : ''}
                {data != null ? ` · всего ${data.total}` : ''}
              </span>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={totalPages === 0 || page >= totalPages}
                onClick={() => setPage(p => p + 1)}
              >
                Вперёд
              </button>
            </div>
          </>
        )}
      </main>

      {selected && (
        <div className="modal-overlay" onClick={closeDetail}>
          <div className="modal-card" onClick={e => e.stopPropagation()} style={{ maxWidth: 520 }}>
            <button type="button" className="modal-close" onClick={closeDetail}>
              ×
            </button>
            <h3 className="modal-title">Напоминание</h3>
            {detailLoading && <p className="reminders-list-muted">Загрузка…</p>}
            {detailError && <div className="reminders-banner-error">{detailError}</div>}
            {!detailLoading && !detailError && selected && (
              <>
                <p className="reminders-list-muted" style={{ marginTop: 8 }}>
                  Статус:{' '}
                  <strong style={{ color: 'var(--text-main)' }}>
                    {selected.status === 'taken' ? 'принято' : 'ожидает'}
                  </strong>{' '}
                  (меняется в календаре)
                </p>
                {saveError && <div className="reminders-banner-error" style={{ marginTop: 8 }}>{saveError}</div>}
                {uploadBanner && <div className="reminders-banner-warn">{uploadBanner}</div>}
                <div className="reminders-detail-grid">
                  <label>
                    Название
                    <input value={editName} onChange={e => setEditName(e.target.value)} />
                  </label>
                  <label>
                    Дата
                    <input type="date" value={editDate} onChange={e => setEditDate(e.target.value)} />
                  </label>
                  <label>
                    Время
                    <input type="time" value={editTime} onChange={e => setEditTime(e.target.value)} />
                  </label>
                  <label>
                    Дозировка
                    <input value={editDosage} onChange={e => setEditDosage(e.target.value)} />
                  </label>
                  <label>
                    Приём
                    <input value={editIntake} onChange={e => setEditIntake(e.target.value)} />
                  </label>
                  <label>
                    Напоминание
                    <input value={editReminder} onChange={e => setEditReminder(e.target.value)} />
                  </label>
                </div>
                <div style={{ marginTop: 16, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={saveLoading}
                    onClick={() => void handleSaveEdit()}
                  >
                    {saveLoading ? 'Сохранение…' : 'Сохранить изменения'}
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={closeDetail}>
                    Закрыть
                  </button>
                </div>
                <AttachmentList
                  reminderId={selected.id}
                  onUploadError={(msg, st) => {
                    if (st === 413) onUploadErr('Файл слишком большой.')
                    else if (st === 415) onUploadErr('Неверный тип файла. Допустимы изображения и PDF.')
                    else onUploadErr(msg)
                  }}
                  onListError={msg => onListErr(msg)}
                  onUnauthorized={onAttachmentUnauthorized}
                />
              </>
            )}
          </div>
        </div>
      )}
    </AppLayout>
  )
}
