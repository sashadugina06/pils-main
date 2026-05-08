import { describe, it, expect } from 'vitest'
import { screen } from '@testing-library/react'
import { LoginPage } from '../LoginPage'
import { renderWithRouter } from '../../test/test-utils'

describe('LoginPage', () => {
  it('renders login form', () => {
    renderWithRouter(<LoginPage />)
    expect(screen.getByRole('heading', { name: /Вход/i })).toBeInTheDocument()
    expect(screen.getByPlaceholderText('email@example.com')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Вход$/i })).toBeInTheDocument()
  })
})
