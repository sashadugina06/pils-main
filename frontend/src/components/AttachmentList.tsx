import { useCallback, useEffect, useState } from 'react'
import {
  deleteReminderAttachment,
  getAttachmentDownloadInfo,
  listReminderAttachments,
  uploadReminderAttachment,
  type Attachment,
} from '../services/api'
import { HttpError } from '../api'

function formatBytes(n: number): string {
  if (n < 1024) return `${n} Б`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} КБ`
  return `${(n / (1024 * 1024)).toFixed(1)} МБ`
}

function formatDate(iso: string): string {
  try {
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return iso
    return d.toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' })
  } catch {
    return iso
  }
}

interface AttachmentListProps {
  reminderId: number
  onUploadError: (message: string, status?: number) => void
  onListError: (message: string, status?: number) => void
  onUnauthorized?: () => void
}

export function AttachmentList({
  reminderId,
  onUploadError,
  onListError,
  onUnauthorized,
}: AttachmentListProps) {
  const [items, setItems] = useState<Attachment[]>([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [deletingId, setDeletingId] = useState<number | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const list = await listReminderAttachments(reminderId)
      setItems(list)
    } catch (e) {
      if (e instanceof HttpError) {
        if (e.status === 401) onUnauthorized?.()
        onListError(e.message, e.status)
      } else {
        onListError(e instanceof Error ? e.message : String(e))
      }
    } finally {
      setLoading(false)
    }
  }, [reminderId, onListError, onUnauthorized])

  useEffect(() => {
    void load()
  }, [load])

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setUploading(true)
    try {
      const created = await uploadReminderAttachment(reminderId, file)
      setItems(prev => [...prev, created])
    } catch (err) {
      if (err instanceof HttpError) {
        if (err.status === 401) onUnauthorized?.()
        if (err.status === 413) onUploadError('Файл слишком большой.', 413)
        else if (err.status === 415) onUploadError('Неверный тип файла. Допустимы изображения и PDF.', 415)
        else onUploadError(err.message, err.status)
      } else {
        onUploadError(err instanceof Error ? err.message : String(err))
      }
    } finally {
      setUploading(false)
    }
  }

  async function handleDownload(att: Attachment) {
    try {
      const { url } = await getAttachmentDownloadInfo(reminderId, att.id)
      window.location.assign(url)
    } catch (e) {
      if (e instanceof HttpError) {
        if (e.status === 401) onUnauthorized?.()
        onListError(e.message, e.status)
      } else {
        onListError(e instanceof Error ? e.message : String(e))
      }
    }
  }

  async function handleDelete(att: Attachment) {
    if (!window.confirm(`Удалить файл «${att.filename}»?`)) return
    setDeletingId(att.id)
    try {
      await deleteReminderAttachment(reminderId, att.id)
      setItems(prev => prev.filter(x => x.id !== att.id))
    } catch (e) {
      if (e instanceof HttpError) {
        if (e.status === 401) onUnauthorized?.()
        onListError(e.message, e.status)
      } else {
        onListError(e instanceof Error ? e.message : String(e))
      }
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="attachment-list">
      <h4 className="attachment-list-title">Вложения</h4>
      <label className="attachment-upload-label">
        <span className="btn btn-secondary" style={{ cursor: uploading ? 'wait' : 'pointer' }}>
          {uploading ? 'Загрузка…' : 'Выбрать файл'}
        </span>
        <input
          type="file"
          accept="image/*,application/pdf"
          className="attachment-file-input"
          disabled={uploading}
          onChange={e => void handleFileChange(e)}
        />
      </label>
      {loading ? (
        <p className="reminders-list-muted">Загрузка списка файлов…</p>
      ) : items.length === 0 ? (
        <p className="reminders-list-muted">Нет вложений</p>
      ) : (
        <table className="attachment-table">
          <thead>
            <tr>
              <th>Имя</th>
              <th>Размер</th>
              <th>Дата</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {items.map(att => (
              <tr key={att.id}>
                <td className="attachment-filename">{att.filename}</td>
                <td>{formatBytes(att.size)}</td>
                <td>{formatDate(att.createdAt)}</td>
                <td className="attachment-actions">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ padding: '4px 10px', fontSize: 12 }}
                    onClick={() => void handleDownload(att)}
                  >
                    Скачать
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ padding: '4px 10px', fontSize: 12, color: '#f87171' }}
                    disabled={deletingId === att.id}
                    onClick={() => void handleDelete(att)}
                  >
                    {deletingId === att.id ? '…' : 'Удалить'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
