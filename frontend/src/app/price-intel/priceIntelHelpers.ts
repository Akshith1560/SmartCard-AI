/**
 * Strict numeric parsing and input validation helpers for Price Intelligence.
 * Never silently substitutes default values when a user enters an empty, invalid,
 * negative, or out-of-range number, and preserves legitimate 0 values.
 */

export type ParseResult =
  | { ok: true; value: number }
  | { ok: false; error: string }

export type OptionalParseResult =
  | { ok: true; value: number | undefined }
  | { ok: false; error: string }

export function parsePositiveNumber(raw: string, label: string): ParseResult {
  const trimmed = raw.trim()
  if (!trimmed) return { ok: false, error: `${label} is required.` }
  const n = Number(trimmed)
  if (!Number.isFinite(n)) return { ok: false, error: `${label} must be a valid number.` }
  if (n <= 0) return { ok: false, error: `${label} must be greater than zero.` }
  return { ok: true, value: n }
}

export function parseNonNegativeNumber(
  raw: string,
  label: string,
  opts?: { max?: number }
): ParseResult {
  const trimmed = raw.trim()
  if (!trimmed) return { ok: false, error: `${label} is required (enter 0 if none).` }
  const n = Number(trimmed)
  if (!Number.isFinite(n)) return { ok: false, error: `${label} must be a valid number.` }
  if (n < 0) return { ok: false, error: `${label} cannot be negative.` }
  if (opts?.max !== undefined && n > opts.max) {
    return { ok: false, error: `${label} must be ${opts.max} or less.` }
  }
  return { ok: true, value: n }
}

export function parseOptionalPositiveNumber(raw: string, label: string): OptionalParseResult {
  const trimmed = raw.trim()
  if (!trimmed) return { ok: true, value: undefined }
  const n = Number(trimmed)
  if (!Number.isFinite(n)) return { ok: false, error: `${label} must be a valid number.` }
  if (n <= 0) return { ok: false, error: `${label} must be greater than zero.` }
  return { ok: true, value: n }
}

export function parseOptionalNonNegativeNumber(raw: string, label: string): OptionalParseResult {
  const trimmed = raw.trim()
  if (!trimmed) return { ok: true, value: undefined }
  const n = Number(trimmed)
  if (!Number.isFinite(n)) return { ok: false, error: `${label} must be a valid number.` }
  if (n < 0) return { ok: false, error: `${label} cannot be negative.` }
  return { ok: true, value: n }
}

export function makeIdempotencyKey(prefix = 'cash'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}
