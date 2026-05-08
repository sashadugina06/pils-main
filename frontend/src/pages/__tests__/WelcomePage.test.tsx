import { describe, it, expect } from 'vitest'
import { screen } from '@testing-library/react'
import { WelcomePage } from '../WelcomePage'
import { renderWithRouter } from '../../test/test-utils'

describe('WelcomePage', () => {
  it('renders main title and PILS subtitle text', () => {
    renderWithRouter(<WelcomePage />)
    expect(screen.getByRole('heading', { level: 1, name: /ДОБРО ПОЖАЛОВАТЬ/i })).toBeInTheDocument()
    expect(screen.getByText(/трекер управления приема лекарств/i)).toBeInTheDocument()
    expect(screen.getByText('PILS')).toBeInTheDocument()
  })
})
