import { describe, it, expect } from 'vitest'
import { screen } from '@testing-library/react'
import { RegisterPage } from '../RegisterPage'
import { renderWithRouter } from '../../test/test-utils'

describe('RegisterPage', () => {
  it('renders registration form', () => {
    renderWithRouter(<RegisterPage />)
    expect(screen.getByRole('heading', { name: /Регистрация/i })).toBeInTheDocument()
    expect(screen.getByPlaceholderText('email@example.com')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Готово/i })).toBeInTheDocument()
  })
})
