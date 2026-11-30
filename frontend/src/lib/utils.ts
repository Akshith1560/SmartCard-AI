import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { formatDistanceToNow } from 'date-fns'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Format a number as Indian Rupee (₹1,00,000)
 */
export function formatINR(amount: number): string {
  if (amount === 0) return '₹0'
  
  const isNegative = amount < 0
  const absAmount = Math.abs(amount)
  
  // Indian number system
  const formatted = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(absAmount)
  
  return isNegative ? `-${formatted}` : formatted
}

/**
 * Format short INR (₹1.2L, ₹45K)
 */
export function formatINRShort(amount: number): string {
  const absAmount = Math.abs(amount)
  const isNegative = amount < 0
  const prefix = isNegative ? '-' : ''
  
  if (absAmount >= 10000000) {
    return `${prefix}₹${(absAmount / 10000000).toFixed(1)}Cr`
  } else if (absAmount >= 100000) {
    return `${prefix}₹${(absAmount / 100000).toFixed(1)}L`
  } else if (absAmount >= 1000) {
    return `${prefix}₹${(absAmount / 1000).toFixed(1)}K`
  }
  return `${prefix}₹${absAmount.toFixed(0)}`
}

/**
 * Format reward points
 */
export function formatPoints(points: number): string {
  if (points >= 1000000) {
    return `${(points / 1000000).toFixed(1)}M pts`
  } else if (points >= 1000) {
    return `${(points / 1000).toFixed(1)}K pts`
  }
  return `${points} pts`
}

/**
 * Calculate effective percentage of benefit vs total spend
 */
export function effectivePct(benefit: number, total: number): string {
  if (total === 0) return '0%'
  const pct = (benefit / total) * 100
  return `${pct.toFixed(2)}%`
}

/**
 * Relative time (e.g. "3 hours ago")
 */
export function timeAgo(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date
  return formatDistanceToNow(d, { addSuffix: true })
}

/**
 * Format a date as "Dec 25, 2024"
 */
export function formatDate(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(d)
}

/**
 * Days until a date
 */
export function daysUntil(date: Date | string): number {
  const d = typeof date === 'string' ? new Date(date) : date
  const now = new Date()
  const diff = d.getTime() - now.getTime()
  return Math.ceil(diff / (1000 * 60 * 60 * 24))
}

/**
 * Truncate text with ellipsis
 */
export function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text
  return `${text.slice(0, maxLength)}…`
}

/**
 * Generate initials from a name
 */
export function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)
}

/**
 * Mask card number to show only last 4 digits
 */
export function maskCardNumber(last4: string): string {
  return `•••• •••• •••• ${last4}`
}

/**
 * Calculate EMI
 */
export function calculateEMI(principal: number, annualRate: number, tenureMonths: number): number {
  if (annualRate === 0) return principal / tenureMonths
  const monthlyRate = annualRate / (12 * 100)
  const emi =
    (principal * monthlyRate * Math.pow(1 + monthlyRate, tenureMonths)) /
    (Math.pow(1 + monthlyRate, tenureMonths) - 1)
  return Math.round(emi)
}

/**
 * Debounce utility
 */
export function debounce<T extends (...args: unknown[]) => unknown>(fn: T, delay: number): (...args: Parameters<T>) => void {
  let timer: ReturnType<typeof setTimeout>
  return (...args: Parameters<T>) => {
    clearTimeout(timer)
    timer = setTimeout(() => fn(...args), delay)
  }
}

/**
 * Sleep utility
 */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/**
 * Check if running in browser
 */
export const isBrowser = typeof window !== 'undefined'

/**
 * Parse JWT payload (without verification - for display only)
 */
export function parseJWT(token: string): Record<string, unknown> | null {
  try {
    const base64Url = token.split('.')[1]
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/')
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    )
    return JSON.parse(jsonPayload)
  } catch {
    return null
  }
}

/**
 * Color for bank
 */
export function getBankGradientClass(bankName: string): string {
  const name = bankName.toLowerCase()
  if (name.includes('hdfc')) return 'card-gradient-hdfc'
  if (name.includes('sbi') || name.includes('state bank')) return 'card-gradient-sbi'
  if (name.includes('icici')) return 'card-gradient-icici'
  if (name.includes('axis')) return 'card-gradient-axis'
  if (name.includes('kotak')) return 'card-gradient-kotak'
  if (name.includes('yes')) return 'card-gradient-yes'
  return 'card-gradient-default'
}
