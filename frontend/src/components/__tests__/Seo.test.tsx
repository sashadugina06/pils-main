import { describe, it, expect } from 'vitest'
import { render, waitFor } from '@testing-library/react'
import { Seo } from '../Seo'

describe('Seo', () => {
  it('updates document title from props', async () => {
    render(
      <Seo
        title="Test PILS Title"
        description="Описание для теста."
        canonicalUrl="http://localhost:5173/"
      />,
    )
    await waitFor(() => {
      expect(document.title).toBe('Test PILS Title')
    })
  })
})
