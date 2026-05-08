import { useEffect, useState } from 'react'
import { Reminder } from './types'
import { api } from './api'

export function useReminders() {
  const [reminders, setReminders] = useState<Reminder[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function load() {
    setLoading(true)
    setError(null)
    try {
      const data = await api.getReminders()
      setReminders(Array.isArray(data) ? data : [])
    } catch (e: any) {
      setError(e.message ?? 'Ошибка загрузки напоминаний')
    } finally {
      setLoading(false)
    }
  }

  async function create(data: Parameters<typeof api.createReminder>[0]) {
    setError(null)
    try {
      await api.createReminder(data)
      await load()
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Ошибка создания напоминания')
      throw e
    }
  }

  async function updateStatus(id: number, status: 'pending' | 'taken') {
    setError(null)
    try {
      const r = await api.updateReminderStatus(id, status)
      setReminders(prev => prev.map(x => (x.id === id ? r : x)))
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Ошибка обновления')
      throw e
    }
  }

  async function remove(id: number) {
    setError(null)
    try {
      await api.deleteReminder(id)
      setReminders(prev => prev.filter(r => r.id !== id))
    } catch (e: any) {
      setError(e.message ?? 'Ошибка удаления напоминания')
      throw e
    }
  }

  useEffect(() => {
    load()
  }, [])

  return { reminders, create, remove, updateStatus, load, loading, error }
}