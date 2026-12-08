'use client'

import React from 'react'
import { Slider } from '@/components/ui/Slider'

interface LiquidSliderProps {
  value: number
  min: number
  max: number
  step?: number
  onChange: (value: number) => void
  onCommit?: (value: number) => void
  ariaLabel: string
  format?: (value: number) => string
  className?: string
}

/**
 * Unified Apple Liquid Glass slider delegate:
 * Routes directly to the canonical `Slider` (`lg-range-control` + `--lens-stretch` + `--lg-angle`)
 * so there is a single source of truth for Liquid Glass slider optics and keyboard accessibility.
 */
export function LiquidSlider({
  value,
  min,
  max,
  step = 1,
  onChange,
  onCommit,
  ariaLabel,
  format,
  className,
}: LiquidSliderProps) {
  return (
    <Slider
      label={ariaLabel}
      value={value}
      min={min}
      max={max}
      step={step}
      onChange={onChange}
      onCommit={onCommit}
      format={format}
      className={className}
    />
  )
}
