import { describe, expect, it } from 'vitest'
import { describeErrorDetail } from './client'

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
