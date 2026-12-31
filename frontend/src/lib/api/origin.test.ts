import { describe, expect, it } from 'vitest'
import { resolveApiBase } from './origin'

describe('API deployment settings', () => {
  it('preserves isolated development and normalizes the configured service', () => {
    expect(resolveApiBase(undefined, false)).toBe('http://localhost:8000')
    expect(resolveApiBase(' https://api.example.org/service/ ', true)).toBe('https://api.example.org/service')
  })

  it.each([undefined, '', ' ', 'https://[::1]', 'https://127.0.0.1', 'https://localhost',
    'http://api.example.org', 'https://name:secret@api.example.org', 'https://api.example.org?debug=1'])(
    'rejects invalid production configuration', value => {
      expect(() => resolveApiBase(value, true)).toThrow()
    })
})
