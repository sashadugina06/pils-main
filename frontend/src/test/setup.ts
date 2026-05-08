import '@testing-library/jest-dom/vitest'
import { vi } from 'vitest'
import * as apiModule from '../api'

/** Не дергать реальный /api/me при монтировании AuthProvider в тестах страниц. */
vi.spyOn(apiModule, 'bootstrapSession').mockResolvedValue(null)
