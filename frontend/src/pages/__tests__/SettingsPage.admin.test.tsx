import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { SettingsPage } from '../SettingsPage'

vi.mock('../../useReminders', () => ({
  useReminders: () => ({
    reminders: [],
    loading: false,
    error: null,
    create: vi.fn(),
    remove: vi.fn(),
    updateStatus: vi.fn(),
    load: vi.fn(),
  }),
}))

vi.mock('../../AuthContext', () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useAuth: () => ({
    user: { id: 2, email: 'regular@test.lab', role: 'user' },
    loading: false,
    error: null,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    invalidateSession: vi.fn(),
  }),
}))

describe('SettingsPage RBAC UI', () => {
  it('does not show admin users section for role=user', () => {
    render(
      <MemoryRouter>
        <SettingsPage />
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading', { name: /Настройки/i })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /Управление пользователями/i })).not.toBeInTheDocument()
  })
})
