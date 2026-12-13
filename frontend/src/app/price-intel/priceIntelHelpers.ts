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

export const UNINITIALIZED_OWNER_KEY = '__owner__'

export function getHouseholdMemberKey(member: Record<string, unknown>, index: number): string {
  const id = member.id != null ? String(member.id).trim() : ''
  if (id) return id
  if (String(member.role || '').toUpperCase() === 'OWNER') return UNINITIALIZED_OWNER_KEY
  return `__member_${index}__`
}

export function resolveSelectedHouseholdMember(
  members: Record<string, unknown>[],
  selectedKey: string
): {
  member: Record<string, unknown> | undefined
  memberId: string | undefined
  displayName: string
  recommendedRail: string
} {
  const member = members.find((m, idx) => getHouseholdMemberKey(m, idx) === selectedKey)
  const rawId = member?.id != null ? String(member.id).trim() : ''
  return {
    member,
    memberId: rawId || undefined,
    displayName: member ? String(member.display_name || '') : '',
    recommendedRail: member?.preferred_payment_summary
      ? String(member.preferred_payment_summary)
      : 'Best Household Card / UPI',
  }
}

export function removeCashEntryFromBridge(
  bridgeData: Record<string, unknown> | null,
  deletedId: string
): Record<string, unknown> | null {
  if (!bridgeData) return null
  const entries = ((bridgeData.cash_entries as Record<string, unknown>[]) || []).filter(
    (entry) => String(entry.id) !== deletedId
  )
  const cashSpent = entries.reduce((sum, entry) => sum + (Number(entry.amount) || 0), 0)
  const digitalSpent = Number(bridgeData.digital_spent_inr) || 0
  const combined = cashSpent + digitalSpent
  const digitalShare = combined > 0 ? Math.round((digitalSpent / combined) * 1000) / 10 : 0
  const cashShare = combined > 0 ? Math.round((cashSpent / combined) * 1000) / 10 : 0
  return {
    ...bridgeData,
    cash_entries: entries,
    cash_spent_inr: Math.round(cashSpent * 100) / 100,
    combined_total_inr: Math.round(combined * 100) / 100,
    digital_share_pct: digitalShare,
    cash_share_pct: cashShare,
  }
}

export interface LatestGenerationGuard {
  next: () => number
  invalidate: () => number
  isCurrent: (gen: number) => boolean
}

export function createLatestGenerationGuard(): LatestGenerationGuard {
  let current = 0
  return {
    next: () => {
      current += 1
      return current
    },
    invalidate: () => {
      current += 1
      return current
    },
    isCurrent: (gen: number) => gen === current,
  }
}
