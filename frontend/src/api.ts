import type { Reminder } from './types'

function apiBase(): string {
  const v = import.meta.env.VITE_API_BASE_URL
  if (v === undefined) return 'http://localhost:8000'
  return v
}

export const BASE = apiBase()

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
    this.name = 'HttpError'
  }
}

let refreshInFlight: Promise<boolean> | null = null

export type MeUser = { id: number; email: string; role: string }

/** Один общий bootstrap, чтобы Strict Mode не запускал два параллельных /api/me + refresh (ротация ломала второй запрос). */
let bootstrapPromise: Promise<MeUser | null> | null = null

export function resetBootstrap() {
  bootstrapPromise = null
}

export function getAccessToken(): string | null {
  return localStorage.getItem('accessToken') ?? localStorage.getItem('token')
}

export function getRefreshToken(): string | null {
  return localStorage.getItem('refreshToken')
}

export function setTokensFromAuthResponse(data: {
  accessToken?: string
  refreshToken?: string
  token?: string
}) {
  const access = data.accessToken ?? data.token ?? ''
  const refresh = data.refreshToken ?? ''
  if (access) {
    localStorage.setItem('accessToken', access)
    localStorage.setItem('token', access)
  }
  if (refresh) {
    localStorage.setItem('refreshToken', refresh)
  }
}

/** Только localStorage (без сброса bootstrap) — для неудачного bootstrap, чтобы не ломать кэш промиса. */
function clearTokensOnly() {
  localStorage.removeItem('accessToken')
  localStorage.removeItem('refreshToken')
  localStorage.removeItem('token')
}

export function clearAuthStorage() {
  clearTokensOnly()
  resetBootstrap()
}

/**
 * Восстановление сессии при загрузке страницы: учитывает только refresh, истёкший access и ретраи внутри request().
 * Определена ниже `request`, чтобы не полагаться на порядок инициализации.
 */
let bootstrapSessionImpl!: () => Promise<MeUser | null>

export async function bootstrapSession(): Promise<MeUser | null> {
  return bootstrapSessionImpl()
}

function isNetworkError(message: string): boolean {
  const s = (message || '').toLowerCase()
  return s.includes('load failed') || s.includes('failed to fetch') || s.includes('network error') || s.includes('networkerror')
}

async function tryRefreshSession(): Promise<boolean> {
  const rt = getRefreshToken()
  if (!rt) return false
  let res: Response
  try {
    res = await fetch(`${BASE}/api/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: rt }),
    })
  } catch {
    return false
  }
  if (!res.ok) return false
  try {
    const data = (await res.json()) as { accessToken?: string; refreshToken?: string; token?: string }
    setTokensFromAuthResponse(data)
    return true
  } catch {
    return false
  }
}

export async function ensureRefreshed(): Promise<boolean> {
  if (!refreshInFlight) {
    refreshInFlight = tryRefreshSession().finally(() => {
      refreshInFlight = null
    })
  }
  return refreshInFlight
}

export async function request<T>(url: string, options: RequestInit = {}, retried = false): Promise<T> {
  const token = getAccessToken()
  const tokenAtStart = token
  const refreshAtStart = getRefreshToken()

  let res: Response
  try {
    res = await fetch(`${BASE}${url}`, {
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
      },
      ...options,
    })
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    if (isNetworkError(msg)) {
      throw new Error('Не удалось подключиться к серверу. Запустите backend: cd backend && uvicorn main:app --reload --port 8000')
    }
    throw e
  }

  const noAuthRetry =
    url.startsWith('/api/login') ||
    url.startsWith('/api/register') ||
    url.startsWith('/api/auth/refresh')

  if (res.status === 401 && !retried && !noAuthRetry && getRefreshToken()) {
    const ok = await ensureRefreshed()
    if (ok) return request<T>(url, options, true)
    // Важно: если параллельно пользователь уже залогинился/зарегистрировался и токены обновились,
    // то "старый" refresh-поток не должен очистить новые токены.
    if (getAccessToken() === tokenAtStart && getRefreshToken() === refreshAtStart) {
      clearAuthStorage()
    }
  }

  if (!res.ok) {
    const text = await res.text()
    let msg: string | null = null
    try {
      const json = JSON.parse(text) as { message?: string; detail?: string | Array<{ msg?: string }> }
      msg =
        json.message ??
        (typeof json.detail === 'string' ? json.detail : Array.isArray(json.detail) ? json.detail[0]?.msg : null) ??
        null
    } catch {
      // response not JSON
    }
    if (res.status === 404 && !msg) {
      msg = 'Сервер недоступен (404). Убедитесь, что backend запущен: cd backend && uvicorn main:app --reload --port 8000'
    }
    throw new HttpError(res.status, msg || text || `Ошибка ${res.status}`)
  }

  try {
    return (await res.json()) as T
  } catch {
    return undefined as unknown as T
  }
}

/** POST multipart/form-data с тем же refresh по 401, без JSON Content-Type. */
export async function requestFormData<T>(url: string, formData: FormData, retried = false): Promise<T> {
  const token = getAccessToken()
  const tokenAtStart = token
  const refreshAtStart = getRefreshToken()

  let res: Response
  try {
    res = await fetch(`${BASE}${url}`, {
      method: 'POST',
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: formData,
    })
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    if (isNetworkError(msg)) {
      throw new Error('Не удалось подключиться к серверу. Запустите backend: cd backend && uvicorn main:app --reload --port 8000')
    }
    throw e
  }

  const noAuthRetry = url.startsWith('/api/login') || url.startsWith('/api/register') || url.startsWith('/api/auth/refresh')

  if (res.status === 401 && !retried && !noAuthRetry && getRefreshToken()) {
    const ok = await ensureRefreshed()
    if (ok) return requestFormData<T>(url, formData, true)
    if (getAccessToken() === tokenAtStart && getRefreshToken() === refreshAtStart) {
      clearAuthStorage()
    }
  }

  if (!res.ok) {
    const text = await res.text()
    let msg: string | null = null
    try {
      const json = JSON.parse(text) as { message?: string; detail?: string | Array<{ msg?: string }> }
      msg =
        json.message ??
        (typeof json.detail === 'string' ? json.detail : Array.isArray(json.detail) ? json.detail[0]?.msg : null) ??
        null
    } catch {
      // response not JSON
    }
    throw new HttpError(res.status, msg || text || `Ошибка ${res.status}`)
  }

  try {
    return (await res.json()) as T
  } catch {
    return undefined as unknown as T
  }
}

bootstrapSessionImpl = () => {
  if (bootstrapPromise) return bootstrapPromise
  bootstrapPromise = (async () => {
    const access = getAccessToken()
    const refresh = getRefreshToken()
    if (!access && !refresh) return null
    if (!access && refresh) {
      const ok = await ensureRefreshed()
      if (!ok) {
        if (getAccessToken() === access && getRefreshToken() === refresh) clearTokensOnly()
        return null
      }
    }
    try {
      return await request<MeUser>('/api/me')
    } catch {
      if (getAccessToken() === access && getRefreshToken() === refresh) clearTokensOnly()
      return null
    }
  })()
  return bootstrapPromise
}

export async function logoutOnServer(): Promise<void> {
  const rt = getRefreshToken()
  if (!rt) return
  try {
    await fetch(`${BASE}/api/auth/logout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: rt }),
    })
  } catch {
    /* offline — всё равно чистим клиент */
  }
}

export const api = {
  getReminders: () => request<Reminder[]>('/api/reminders'),

  createReminder: (data: {
    name: string
    date: string
    endDate?: string
    periodicity?: 'daily' | 'every_2_days' | 'every_3_days'
    time?: string
    dosage?: string
    intake?: string
    reminder?: string
  }) =>
    request<Reminder>('/api/reminders', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateReminderStatus: (id: number, status: 'pending' | 'taken') =>
    request<Reminder>(`/api/reminders/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  deleteReminder: (id: number) => request(`/api/reminders/${id}`, { method: 'DELETE' }),

  changePassword: (currentPassword: string, newPassword: string) =>
    request<{ ok: boolean }>('/api/me/password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),

  deleteUser: (userId: number) => request(`/api/users/${userId}`, { method: 'DELETE' }),

  register: async (email: string, password: string) => {
    const data = await request<{
      accessToken?: string
      refreshToken?: string
      token?: string
      user: { id: number; email: string; role: string }
    }>('/api/register', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    })
    setTokensFromAuthResponse(data)
    resetBootstrap()
    return data
  },

  login: async (email: string, password: string) => {
    const data = await request<{
      accessToken?: string
      refreshToken?: string
      token?: string
      user: { id: number; email: string; role: string }
    }>('/api/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    })
    setTokensFromAuthResponse(data)
    resetBootstrap()
    return data
  },

  me: () => request<{ id: number; email: string; role: string }>('/api/me'),

  getUsers: () => request<{ id: number; email: string; role: string }[]>('/api/users'),

  setUserRole: (userId: number, role: string) =>
    request<{ id: number; email: string; role: string }>(`/api/users/${userId}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    }),
}
