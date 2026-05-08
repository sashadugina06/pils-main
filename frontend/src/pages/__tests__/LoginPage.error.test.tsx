import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BrowserRouter } from 'react-router-dom'
import * as apiModule from '../../api'
import { AuthProvider } from '../../AuthContext'
import { LoginPage } from '../LoginPage'

describe('LoginPage API error', () => {
  beforeEach(() => {
    vi.spyOn(apiModule, 'bootstrapSession').mockResolvedValue(null)
    vi.spyOn(apiModule.api, 'login').mockRejectedValue(new Error('Неверный email или пароль'))
  })

  afterEach(() => {
    vi.mocked(apiModule.api.login).mockRestore()
  })

  it('shows error message when login fails', async () => {
    const user = userEvent.setup()
    render(
      <BrowserRouter>
        <AuthProvider>
          <LoginPage />
        </AuthProvider>
      </BrowserRouter>,
    )

    await user.type(screen.getByPlaceholderText('email@example.com'), 'fail@test.lab')
    await user.type(screen.getByPlaceholderText('••••••••'), 'wrongpass')
    await user.click(screen.getByRole('button', { name: /Вход$/i }))

    await waitFor(() => {
      expect(screen.getByText(/Неверный email или пароль/)).toBeInTheDocument()
    })
  })
})
