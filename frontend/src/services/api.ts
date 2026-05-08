import { request, requestFormData } from '../api'
import type { Reminder } from '../types'

export type RemindersSortBy = 'date' | 'name' | 'status'
export type RemindersSortOrder = 'asc' | 'desc'

export interface RemindersQueryParams {
  date_from?: string
  date_to?: string
  status?: 'pending' | 'taken'
  intake?: string
  q?: string
  sort_by?: RemindersSortBy
  sort_order?: RemindersSortOrder
  page?: number
  page_size?: number
}

export interface ReminderPage {
  items: Reminder[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export interface ReminderPatchBody {
  name?: string
  date?: string
  time?: string
  dosage?: string
  intake?: string
  reminder?: string
}

export interface Attachment {
  id: number
  reminderId: number
  filename: string
  contentType: string
  size: number
  createdAt: string
}

export interface PresignedDownload {
  url: string
  expiresIn: number
}

function buildQuery(params: RemindersQueryParams): string {
  const sp = new URLSearchParams()
  if (params.date_from) sp.set('date_from', params.date_from)
  if (params.date_to) sp.set('date_to', params.date_to)
  if (params.status) sp.set('status', params.status)
  if (params.intake?.trim()) sp.set('intake', params.intake.trim())
  if (params.q?.trim()) sp.set('q', params.q.trim())
  if (params.sort_by) sp.set('sort_by', params.sort_by)
  if (params.sort_order) sp.set('sort_order', params.sort_order)
  if (params.page != null) sp.set('page', String(params.page))
  if (params.page_size != null) sp.set('page_size', String(params.page_size))
  const q = sp.toString()
  return q ? `?${q}` : ''
}

export async function fetchRemindersQuery(params: RemindersQueryParams): Promise<ReminderPage> {
  return request<ReminderPage>(`/api/reminders/query${buildQuery(params)}`)
}

export async function fetchReminderById(id: number): Promise<Reminder> {
  return request<Reminder>(`/api/reminders/${id}`)
}

export async function patchReminder(id: number, body: ReminderPatchBody): Promise<Reminder> {
  return request<Reminder>(`/api/reminders/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  })
}

export async function listReminderAttachments(reminderId: number): Promise<Attachment[]> {
  return request<Attachment[]>(`/api/reminders/${reminderId}/attachments`)
}

export async function uploadReminderAttachment(reminderId: number, file: File): Promise<Attachment> {
  const fd = new FormData()
  fd.append('file', file)
  return requestFormData<Attachment>(`/api/reminders/${reminderId}/attachments`, fd)
}

export async function getAttachmentDownloadInfo(
  reminderId: number,
  attachmentId: number,
): Promise<PresignedDownload> {
  return request<PresignedDownload>(
    `/api/reminders/${reminderId}/attachments/${attachmentId}/download`,
  )
}

export async function deleteReminderAttachment(reminderId: number, attachmentId: number): Promise<void> {
  await request<unknown>(`/api/reminders/${reminderId}/attachments/${attachmentId}`, {
    method: 'DELETE',
  })
}

/** Справочник препаратов: openFDA через backend (ЛР4). Требуется JWT. */
export interface DrugInfoDTO {
  query: string
  found: boolean
  name?: string | null
  brandNames?: string[]
  genericNames?: string[]
  purpose?: string | null
  indications?: string | null
  warnings?: string | null
  dosage?: string | null
  source: string
  sourceUrl?: string | null
  error?: string | null
}

export async function fetchDrugInfo(query: string): Promise<DrugInfoDTO> {
  const sp = new URLSearchParams({ query })
  return request<DrugInfoDTO>(`/api/drug-info?${sp.toString()}`)
}
