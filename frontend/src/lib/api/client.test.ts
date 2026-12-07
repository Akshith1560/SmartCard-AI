import { describe, expect, it } from 'vitest'
import { describeErrorDetail, isSameAccount, tokenSubject } from './client'

describe('describeErrorDetail', () => {
  it('keeps plain string details', () => {
    expect(describeErrorDetail('Review item not found.')).toBe('Review item not found.')
  })
  it('reads FastAPI validation errors instead of showing raw JSON', () => {
    const detail = [{ type: 'value_error', loc: ['body', 'notes'], msg: "Value error, Notes can't contain a 12-19 digit number." }]
    expect(describeErrorDetail(detail)).toBe("Notes can't contain a 12-19 digit number.")
  })
  it('returns null for shapes it cannot describe', () => {
    expect(describeErrorDetail({ unexpected: true })).toBeNull()
    expect(describeErrorDetail(undefined)).toBeNull()
  })
})

const jwt = (sub: unknown) => `h.${btoa(JSON.stringify({ sub })).replace(/=+$/, '')}.s`

describe('isSameAccount', () => {
  it('reads the subject from a token', () => {
    expect(tokenSubject(jwt('user-1'))).toBe('user-1')
  })
  it('is true only when both tokens belong to the same account', () => {
    expect(isSameAccount(jwt('user-1'), jwt('user-1'))).toBe(true)
    expect(isSameAccount(jwt('user-1'), jwt('user-2'))).toBe(false)
  })
  it('never matches when a token cannot be read', () => {
    expect(isSameAccount(null, null)).toBe(false)
    expect(isSameAccount('garbage', 'garbage')).toBe(false)
    expect(isSameAccount(jwt(undefined), jwt(undefined))).toBe(false)
  })
})
