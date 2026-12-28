'use client'

import React, { useCallback, useRef } from 'react'
import { motion, useMotionTemplate, useMotionValue, useSpring } from 'framer-motion'
import { useHydratedReducedMotion } from '@/lib/useHydratedReducedMotion'
import { computeSpatialTiltAngles } from '@/lib/motion'

interface InteractiveTiltCardProps {
  children: React.ReactNode
  className?: string
  glareColor?: string
  maxTilt?: number
}

export function InteractiveTiltCard({
  children,
  className = '',
  glareColor = 'rgba(255, 255, 255, 0.28)',
  maxTilt = 9,
}: InteractiveTiltCardProps) {
  const prefersReducedMotion = useHydratedReducedMotion()
  const ref = useRef<HTMLDivElement>(null)
  const rawRx = useMotionValue(0)
  const rawRy = useMotionValue(0)
  const rawGx = useMotionValue(50)
  const rawGy = useMotionValue(50)
  const rawOpacity = useMotionValue(0)

  const rotateX = useSpring(rawRx, { stiffness: 260, damping: 24 })
  const rotateY = useSpring(rawRy, { stiffness: 260, damping: 24 })
  const gx = useSpring(rawGx, { stiffness: 240, damping: 26 })
  const gy = useSpring(rawGy, { stiffness: 240, damping: 26 })
  const sheenOpacity = useSpring(rawOpacity, { stiffness: 220, damping: 26 })

  const sheen = useMotionTemplate`radial-gradient(280px circle at ${gx}% ${gy}%, ${glareColor}, transparent 70%)`

  const onPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (prefersReducedMotion || e.pointerType === 'touch' || !ref.current) return
      const sample = computeSpatialTiltAngles(
        e.clientX,
        e.clientY,
        ref.current.getBoundingClientRect(),
        maxTilt
      )
      if (!sample) return
      rawRy.set(sample.rotateY)
      rawRx.set(sample.rotateX)
      rawGx.set(sample.glareX)
      rawGy.set(sample.glareY)
      rawOpacity.set(1)
    },
    [prefersReducedMotion, maxTilt, rawRx, rawRy, rawGx, rawGy, rawOpacity]
  )

  const onPointerLeave = useCallback(() => {
    rawRx.set(0)
    rawRy.set(0)
    rawOpacity.set(0)
  }, [rawRx, rawRy, rawOpacity])

  return (
    <div style={{ perspective: '950px' }} className="shrink-0">
      <motion.div
        ref={ref}
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
        style={
          prefersReducedMotion
            ? undefined
            : {
                rotateX,
                rotateY,
                transformStyle: 'preserve-3d',
              }
        }
        className={`relative overflow-hidden ${className}`}
      >
        {children}
        {!prefersReducedMotion && (
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-[inherit]"
            style={{ background: sheen, opacity: sheenOpacity }}
          />
        )}
      </motion.div>
    </div>
  )
}
