import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Routes, Route, Navigate } from 'react-router-dom'

vi.mock('../../AuthContext', () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useAuth: vi.fn(),
}))

import { useAuth } from '../../AuthContext'

/** Тот же паттерн, что в main.tsx: без пользователя — только /login. */
function PrivateRoute({ children }: { children: React.ReactElement }) {
  const { user, loading } = useAuth()
  if (loading) return <div>Проверка авторизации...</div>
  if (!user) return <Navigate to="/login" replace />
  return children
}

describe('Protected route without auth', () => {
  it('redirects unauthenticated user to login route', () => {
    vi.mocked(useAuth).mockReturnValue({
      user: null,
      loading: false,
      error: null,
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
      invalidateSession: vi.fn(),
    })

    render(
      <MemoryRouter initialEntries={['/secret']}>
        <Routes>
          <Route
            path="/secret"
            element={
              <PrivateRoute>
                <div>internal-protected</div>
              </PrivateRoute>
            }
          />
          <Route path="/login" element={<div>login-route-visible</div>} />
        </Routes>
      </MemoryRouter>,
    )

    expect(screen.getByText('login-route-visible')).toBeInTheDocument()
    expect(screen.queryByText('internal-protected')).not.toBeInTheDocument()
  })
})
