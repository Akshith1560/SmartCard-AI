'use client'

import React, { useId, useRef, useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { motion, useReducedMotion } from 'framer-motion'

export interface PinCodeInputProps {
  label: string
  value: string
  onChange: (nextPin: string) => void
  disabled?: boolean
  error?: string | null
  hint?: string
  idPrefix?: string
  autoFocus?: boolean
}

const PIN_LENGTH = 6

export function PinCodeInput({
  label,
  value,
  onChange,
  disabled = false,
  error = null,
  hint,
  idPrefix,
  autoFocus = false,
}: PinCodeInputProps) {
  const reactId = useId()
  const baseId = idPrefix || `pin-${reactId}`
  const [revealed, setRevealed] = useState(false)
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null)
  const inputRefs = useRef<Array<HTMLInputElement | null>>([])
  const prefersReducedMotion = useReducedMotion()

  const sanitized = value.replace(/\D/g, '').slice(0, PIN_LENGTH)
  const digits = Array.from({ length: PIN_LENGTH }, (_, i) => sanitized[i] || '')

  const focusSlot = (index: number) => {
    const clamped = Math.max(0, Math.min(PIN_LENGTH - 1, index))
    inputRefs.current[clamped]?.focus()
    inputRefs.current[clamped]?.select()
  }

  const updateDigit = (index: number, raw: string) => {
    const clean = raw.replace(/\D/g, '')
    if (!clean) {
      const next = digits.slice()
      next[index] = ''
      onChange(next.join(''))
      return
    }

    // Handle multi-digit entry or paste directly into an individual box
    if (clean.length > 1) {
      const next = digits.slice()
      let cursor = index
      for (const ch of clean) {
        if (cursor >= PIN_LENGTH) break
        next[cursor] = ch
        cursor++
      }
      onChange(next.join('').slice(0, PIN_LENGTH))
      focusSlot(Math.min(cursor, PIN_LENGTH - 1))
      return
    }

    const next = digits.slice()
    next[index] = clean[0]
    onChange(next.join(''))
    if (index < PIN_LENGTH - 1) {
      focusSlot(index + 1)
    }
  }

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      e.preventDefault()
      if (digits[index]) {
        const next = digits.slice()
        next[index] = ''
        onChange(next.join(''))
      } else if (index > 0) {
        const next = digits.slice()
        next[index - 1] = ''
        onChange(next.join(''))
        focusSlot(index - 1)
      }
      return
    }
    if (e.key === 'ArrowLeft') {
      e.preventDefault()
      focusSlot(index - 1)
      return
    }
    if (e.key === 'ArrowRight') {
      e.preventDefault()
      focusSlot(index + 1)
      return
    }
    if (e.key === 'Home') {
      e.preventDefault()
      focusSlot(0)
      return
    }
    if (e.key === 'End') {
      e.preventDefault()
      focusSlot(PIN_LENGTH - 1)
    }
  }

  const handlePaste = (index: number, e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault()
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, PIN_LENGTH)
    if (!pasted) return
    const next = digits.slice()
    const startAt = pasted.length >= PIN_LENGTH ? 0 : index
    for (let i = 0; i < pasted.length && startAt + i < PIN_LENGTH; i++) {
      next[startAt + i] = pasted[i]
    }
    const merged = next.join('').slice(0, PIN_LENGTH)
    onChange(merged)
    focusSlot(Math.min(startAt + pasted.length, PIN_LENGTH - 1))
  }

  const describedBy = [error ? `${baseId}-error` : null, hint ? `${baseId}-hint` : null]
    .filter(Boolean)
    .join(' ')

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={`${baseId}-0`}
          className="text-xs font-semibold text-[rgb(var(--text-primary))]"
        >
          {label}
        </label>
        <button
          type="button"
          onClick={() => setRevealed((prev) => !prev)}
          disabled={disabled}
          aria-pressed={revealed}
          aria-label={revealed ? `Hide ${label}` : `Show ${label}`}
          className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))] hover:bg-black/[0.04] dark:hover:bg-white/[0.08] transition-colors focus-ring disabled:opacity-50"
        >
          {revealed ? (
            <>
              <EyeOff className="w-3.5 h-3.5" aria-hidden="true" /> Hide
            </>
          ) : (
            <>
              <Eye className="w-3.5 h-3.5" aria-hidden="true" /> Show
            </>
          )}
        </button>
      </div>

      <motion.div
        role="group"
        aria-label={label}
        animate={
          error && !prefersReducedMotion
            ? { x: [0, -6, 6, -4, 4, 0] }
            : { x: 0 }
        }
        transition={{ duration: 0.32 }}
        className="grid grid-cols-6 gap-2 sm:gap-2.5 max-w-[340px]"
      >
        {digits.map((digit, index) => {
          const isFilled = digit !== ''
          const isFocused = focusedIndex === index
          return (
            <div key={index} className="relative">
              <input
                ref={(el) => {
                  inputRefs.current[index] = el
                }}
                id={`${baseId}-${index}`}
                type={revealed ? 'text' : 'password'}
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="off"
                autoFocus={autoFocus && index === 0}
                maxLength={6}
                disabled={disabled}
                value={digit}
                aria-label={`${label} digit ${index + 1} of ${PIN_LENGTH}`}
                aria-invalid={Boolean(error)}
                aria-describedby={describedBy || undefined}
                onFocus={() => setFocusedIndex(index)}
                onBlur={() => setFocusedIndex((curr) => (curr === index ? null : curr))}
                onChange={(e) => updateDigit(index, e.target.value)}
                onKeyDown={(e) => handleKeyDown(index, e)}
                onPaste={(e) => handlePaste(index, e)}
                className={`w-full min-h-[48px] sm:min-h-[54px] rounded-[14px] text-center text-lg sm:text-xl font-semibold tabular-nums transition-all focus:outline-none backdrop-blur-md [-webkit-backdrop-filter:blur(12px)] ${
                  error
                    ? 'border border-danger-500/70 bg-danger-500/10 text-danger-700 dark:text-red-300 ring-2 ring-danger-500/20'
                    : isFocused
                      ? 'border border-primary-500 bg-[rgb(var(--bg-surface))] text-[rgb(var(--text-primary))] ring-2 ring-primary-500/25 shadow-sm'
                      : isFilled
                        ? 'hairline-border bg-[rgb(var(--bg-surface))] text-[rgb(var(--text-primary))] shadow-xs'
                        : 'hairline-border bg-[rgb(var(--bg-surface-sub))] text-[rgb(var(--text-primary))] hover:bg-[rgb(var(--bg-surface))]'
                } disabled:opacity-50`}
              />
              {!isFilled && !isFocused && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 flex items-center justify-center text-lg text-[rgb(var(--text-tertiary))] select-none"
                >
                  ·
                </span>
              )}
            </div>
          )
        })}
      </motion.div>

      {error && (
        <p id={`${baseId}-error`} role="alert" className="text-xs font-medium text-danger-600 dark:text-red-400">
          {error}
        </p>
      )}
      {hint && !error && (
        <p id={`${baseId}-hint`} className="text-[11px] text-[rgb(var(--text-secondary))]">
          {hint}
        </p>
      )}
    </div>
  )
}
