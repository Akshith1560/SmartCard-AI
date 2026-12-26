'use client'

import React, { useCallback, useRef, useState } from 'react'
import Image from 'next/image'
import { AnimatePresence, motion, useMotionTemplate, useMotionValue, useSpring } from 'framer-motion'
import { useHydratedReducedMotion } from '@/lib/useHydratedReducedMotion'
import { Rotate3d, ShieldCheck, Sparkles, Wifi } from 'lucide-react'

interface HeroCardSpec {
  id: string
  name: string
  issuer: string
  network: string
  artwork: string
  rewardBadge: string
  emiBadge: string
  tagline: string
  auraPrimary: string
  auraSecondary: string
  auraAccent: string
  swatch: string
  cardGradient: string
  backHighlight: string
}

const HERO_CARDS: HeroCardSpec[] = [
  {
    id: 'smartcard-ai-titanium',
    name: 'SmartCard Titanium',
    issuer: 'SmartCard AI',
    network: 'Universal Router',
    artwork: '/card-art/smartcard-ai-titanium.png',
    rewardBadge: '+5.4% Avg Yield',
    emiBadge: '₹0 Hidden EMI',
    tagline: 'Routes every checkout to your highest-return card or UPI rail automatically.',
    auraPrimary: 'rgba(56, 189, 248, 0.55)',
    auraSecondary: 'rgba(168, 85, 247, 0.50)',
    auraAccent: 'rgba(236, 72, 153, 0.42)',
    swatch: '#38bdf8',
    cardGradient: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 45%, #312e81 100%)',
    backHighlight: 'from-sky-400 via-indigo-400 to-fuchsia-400',
  },
  {
    id: 'hdfc-infinia-metal',
    name: 'HDFC Infinia Metal',
    issuer: 'HDFC Bank',
    network: 'Visa Infinite',
    artwork: '/card-art/hdfc-infinia-metal.png',
    rewardBadge: '16.5% SmartBuy',
    emiBadge: '3.3% Base Points',
    tagline: 'Flagship invite-only metal card with uncapped lounge access & SmartBuy multipliers.',
    auraPrimary: 'rgba(251, 191, 36, 0.50)',
    auraSecondary: 'rgba(244, 63, 94, 0.44)',
    auraAccent: 'rgba(139, 92, 246, 0.36)',
    swatch: '#f59e0b',
    cardGradient: 'linear-gradient(135deg, #1c1917 0%, #451a03 52%, #78350f 100%)',
    backHighlight: 'from-amber-300 via-orange-400 to-rose-400',
  },
  {
    id: 'axis-atlas-in',
    name: 'Axis Atlas',
    issuer: 'Axis Bank',
    network: 'Visa Signature',
    artwork: '/card-art/axis-atlas-in.png',
    rewardBadge: '10% Travel Miles',
    emiBadge: 'EDGE Transfer 1:2',
    tagline: 'High-velocity travel miles across airlines and hotels with transparent milestone tiers.',
    auraPrimary: 'rgba(99, 102, 241, 0.55)',
    auraSecondary: 'rgba(236, 72, 153, 0.48)',
    auraAccent: 'rgba(14, 165, 233, 0.42)',
    swatch: '#ec4899',
    cardGradient: 'linear-gradient(135deg, #0f172a 0%, #3b0764 50%, #831843 100%)',
    backHighlight: 'from-indigo-400 via-fuchsia-400 to-pink-400',
  },
  {
    id: 'chase-sapphire-reserve-us',
    name: 'Sapphire Reserve',
    issuer: 'Chase',
    network: 'Visa Infinite',
    artwork: '/card-art/chase-sapphire-reserve-us.png',
    rewardBadge: '3x Travel & Dining',
    emiBadge: 'Zero FX Markup',
    tagline: 'Global travel metal card with instant points valuation and trip protection.',
    auraPrimary: 'rgba(37, 99, 235, 0.55)',
    auraSecondary: 'rgba(16, 185, 129, 0.48)',
    auraAccent: 'rgba(6, 182, 212, 0.44)',
    swatch: '#10b981',
    cardGradient: 'linear-gradient(135deg, #020617 0%, #172554 50%, #064e3b 100%)',
    backHighlight: 'from-cyan-300 via-blue-400 to-emerald-400',
  },
  {
    id: 'apple-card-us',
    name: 'Apple Card Titanium',
    issuer: 'Goldman Sachs',
    network: 'Mastercard',
    artwork: '/card-art/apple-card-us.png',
    rewardBadge: '3% Daily Cash',
    emiBadge: 'Zero Annual Fee',
    tagline: 'Laser-etched titanium minimalism with zero printed card number or CVV.',
    auraPrimary: 'rgba(14, 165, 233, 0.46)',
    auraSecondary: 'rgba(52, 211, 153, 0.46)',
    auraAccent: 'rgba(244, 114, 182, 0.40)',
    swatch: '#14b8a6',
    cardGradient: 'linear-gradient(135deg, #1e293b 0%, #334155 48%, #0f172a 100%)',
    backHighlight: 'from-emerald-300 via-sky-300 to-pink-300',
  },
]

const ORBITAL_CARD_VARIANTS = {
  enter: (dir: number) => ({
    x: dir * 135,
    y: 10,
    scale: 0.78,
    rotateY: dir * 68,
    rotateZ: dir * 8,
    opacity: 0,
  }),
  center: {
    x: 0,
    y: 0,
    scale: 1,
    rotateY: 0,
    rotateZ: 0,
    opacity: 1,
  },
  exit: (dir: number) => ({
    x: -dir * 135,
    y: -8,
    scale: 0.78,
    rotateY: -dir * 68,
    rotateZ: -dir * 8,
    opacity: 0,
  }),
}

export function Interactive3DHeroStage() {
  const prefersReducedMotion = useHydratedReducedMotion()
  const stageRef = useRef<HTMLDivElement>(null)
  const [[activeIndex, direction], setCardState] = useState<[number, number]>([0, 1])
  const [isFlipped, setIsFlipped] = useState(false)

  const rawRotateX = useMotionValue(0)
  const rawRotateY = useMotionValue(0)
  const glareX = useMotionValue(50)
  const glareY = useMotionValue(35)

  const rotateX = useSpring(rawRotateX, { stiffness: 190, damping: 22, mass: 0.6 })
  const rotateY = useSpring(rawRotateY, { stiffness: 190, damping: 22, mass: 0.6 })
  const smoothGlareX = useSpring(glareX, { stiffness: 220, damping: 26 })
  const smoothGlareY = useSpring(glareY, { stiffness: 220, damping: 26 })

  const holographicGlare = useMotionTemplate`radial-gradient(circle at ${smoothGlareX}% ${smoothGlareY}%, rgba(255,255,255,0.42) 0%, rgba(125,211,252,0.22) 24%, rgba(232,121,249,0.16) 46%, transparent 72%)`

  const activeCard = HERO_CARDS[activeIndex]
  const prevIndex = (activeIndex - 1 + HERO_CARDS.length) % HERO_CARDS.length
  const nextIndex = (activeIndex + 1) % HERO_CARDS.length

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (prefersReducedMotion || !stageRef.current) return
      const rect = stageRef.current.getBoundingClientRect()
      const px = (e.clientX - rect.left) / rect.width
      const py = (e.clientY - rect.top) / rect.height
      const clampedX = Math.max(0, Math.min(1, px))
      const clampedY = Math.max(0, Math.min(1, py))
      rawRotateY.set((clampedX - 0.5) * 32)
      rawRotateX.set((0.5 - clampedY) * 24)
      glareX.set(clampedX * 100)
      glareY.set(clampedY * 100)
    },
    [prefersReducedMotion, rawRotateX, rawRotateY, glareX, glareY]
  )

  const handlePointerLeave = useCallback(() => {
    rawRotateX.set(0)
    rawRotateY.set(0)
    glareX.set(50)
    glareY.set(35)
  }, [rawRotateX, rawRotateY, glareX, glareY])

  const selectCard = useCallback((targetIdx: number, explicitDir?: number) => {
    setCardState(([curr]) => {
      if (curr === targetIdx) return [curr, 1]
      if (explicitDir !== undefined) return [targetIdx, explicitDir]
      const len = HERO_CARDS.length
      const forwardSteps = (targetIdx - curr + len) % len
      const backwardSteps = (curr - targetIdx + len) % len
      return [targetIdx, forwardSteps <= backwardSteps ? 1 : -1]
    })
    setIsFlipped(false)
  }, [])

  return (
    <div className="relative w-full select-none">
      {/* Interactive 3D Stage Container */}
      <div
        ref={stageRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className="relative mx-auto w-full max-w-[540px] rounded-[32px] p-4 sm:p-6 overflow-hidden hairline-border bg-white/55 dark:bg-slate-950/65 shadow-card"
        style={{
          WebkitBackdropFilter: 'blur(24px) saturate(180%)',
          backdropFilter: 'blur(24px) saturate(180%)',
        }}
      >
        {/* Dynamic Multi-Colour Aurora Orbs */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -left-16 w-64 h-64 rounded-full blur-3xl transition-colors duration-700 smart-aurora-pulse"
          style={{ background: activeCard.auraPrimary }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -right-16 w-72 h-72 rounded-full blur-3xl transition-colors duration-700 smart-aurora-pulse"
          style={{ background: activeCard.auraSecondary, animationDelay: '1.6s' }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-56 h-56 rounded-full blur-3xl transition-colors duration-700 opacity-75"
          style={{ background: activeCard.auraAccent }}
        />

        {/* Top Micro Status Row */}
        <div className="relative z-10 flex items-center justify-between gap-2 mb-4">
          <div className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold bg-white/80 dark:bg-white/10 text-[rgb(var(--text-primary))] hairline-border">
            <Sparkles className="w-3.5 h-3.5 text-fuchsia-500 dark:text-fuchsia-400" aria-hidden="true" />
            <span>Interactive 3D Stage</span>
          </div>
          <button
            type="button"
            onClick={() => setIsFlipped((f) => !f)}
            aria-label={isFlipped ? 'Flip 3D card to front' : 'Flip 3D card to back'}
            className="inline-flex items-center gap-1.5 rounded-full px-3 min-h-[32px] text-[11px] font-semibold bg-white/85 dark:bg-white/15 hover:bg-white dark:hover:bg-white/25 text-[rgb(var(--text-primary))] hairline-border transition-colors focus-ring"
          >
            <Rotate3d className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
            <span>{isFlipped ? 'Show Front' : 'Flip 3D'}</span>
          </button>
        </div>

        {/* 3D Orbital Perspective Arena */}
        <div
          className="relative z-10 flex items-center justify-center py-5 sm:py-7 min-h-[215px] sm:min-h-[252px]"
          style={{ perspective: '1200px' }}
        >
          {/* Left Flanking Background Card */}
          <motion.button
            key={`prev-${HERO_CARDS[prevIndex].id}`}
            type="button"
            onClick={() => selectCard(prevIndex, -1)}
            aria-label={`Switch to ${HERO_CARDS[prevIndex].name}`}
            initial={prefersReducedMotion ? false : { opacity: 0.35, scale: 0.76 }}
            animate={{ opacity: 0.68, scale: 0.84 }}
            whileHover={prefersReducedMotion ? undefined : { opacity: 0.96, scale: 0.89 }}
            transition={{ type: 'spring', stiffness: 260, damping: 24 }}
            className="hidden sm:block absolute left-1 w-[150px] aspect-[1.586/1] rounded-[16px] overflow-hidden shadow-lg focus-ring"
            style={{
              transform: 'translateX(-18px) translateZ(-90px) rotateY(24deg) rotateZ(-6deg)',
              background: HERO_CARDS[prevIndex].cardGradient,
            }}
          >
            <Image
              src={HERO_CARDS[prevIndex].artwork}
              alt=""
              fill
              sizes="150px"
              className="object-cover opacity-90"
            />
          </motion.button>

          {/* Right Flanking Background Card */}
          <motion.button
            key={`next-${HERO_CARDS[nextIndex].id}`}
            type="button"
            onClick={() => selectCard(nextIndex, 1)}
            aria-label={`Switch to ${HERO_CARDS[nextIndex].name}`}
            initial={prefersReducedMotion ? false : { opacity: 0.35, scale: 0.76 }}
            animate={{ opacity: 0.68, scale: 0.84 }}
            whileHover={prefersReducedMotion ? undefined : { opacity: 0.96, scale: 0.89 }}
            transition={{ type: 'spring', stiffness: 260, damping: 24 }}
            className="hidden sm:block absolute right-1 w-[150px] aspect-[1.586/1] rounded-[16px] overflow-hidden shadow-lg focus-ring"
            style={{
              transform: 'translateX(18px) translateZ(-90px) rotateY(-24deg) rotateZ(6deg)',
              background: HERO_CARDS[nextIndex].cardGradient,
            }}
          >
            <Image
              src={HERO_CARDS[nextIndex].artwork}
              alt=""
              fill
              sizes="150px"
              className="object-cover opacity-90"
            />
          </motion.button>

          {/* Center Hero 3D Interactive Metal Card with Directional Orbital Spin Transition */}
          <motion.div
            style={{
              rotateX: prefersReducedMotion ? 0 : rotateX,
              rotateY: prefersReducedMotion ? 0 : rotateY,
              transformStyle: 'preserve-3d',
            }}
            className="relative z-20 w-[86%] max-w-[330px] aspect-[1.586/1]"
          >
            <AnimatePresence mode="popLayout" initial={false} custom={direction}>
              <motion.div
                key={activeCard.id}
                custom={direction}
                variants={prefersReducedMotion ? undefined : ORBITAL_CARD_VARIANTS}
                initial={prefersReducedMotion ? { opacity: 0 } : 'enter'}
                animate={prefersReducedMotion ? { opacity: 1 } : 'center'}
                exit={prefersReducedMotion ? { opacity: 0 } : 'exit'}
                transition={
                  prefersReducedMotion
                    ? { duration: 0.12 }
                    : { type: 'spring', stiffness: 235, damping: 23, mass: 0.78 }
                }
                onClick={() => setIsFlipped((f) => !f)}
                className="w-full h-full cursor-pointer smart-3d-preserve"
              >
                <motion.div
                  animate={{ rotateY: isFlipped ? 180 : 0 }}
                  transition={
                    prefersReducedMotion
                      ? { duration: 0.01 }
                      : { type: 'spring', stiffness: 170, damping: 20, mass: 0.8 }
                  }
                  className="relative w-full h-full smart-3d-preserve"
                >
                  {/* FRONT FACE */}
                  <div
                    className="absolute inset-0 rounded-[22px] overflow-hidden smart-backface-hidden shadow-[0_24px_60px_-15px_rgba(15,23,42,0.55)] border border-white/35"
                    style={{ background: activeCard.cardGradient }}
                  >
                    <Image
                      src={activeCard.artwork}
                      alt={activeCard.name}
                      fill
                      priority
                      sizes="(max-width: 640px) 86vw, 330px"
                      className="object-cover"
                    />
                    {/* Prismatic Arrival Light-Sweep Flash */}
                    {!prefersReducedMotion && (
                      <motion.div
                        aria-hidden="true"
                        initial={{ x: direction >= 0 ? '-130%' : '130%', opacity: 0.85 }}
                        animate={{ x: direction >= 0 ? '145%' : '-145%', opacity: 0 }}
                        transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
                        className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12"
                        style={{
                          background:
                            'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.55) 45%, rgba(125,211,252,0.35) 65%, transparent 100%)',
                        }}
                      />
                    )}
                    {/* Live Holographic Specular Glare */}
                    <motion.div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0"
                      style={{ background: holographicGlare }}
                    />
                    {/* Bottom Frosted Caption Strip */}
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 px-4 py-2.5 flex items-center justify-between text-white bg-gradient-to-t from-black/75 via-black/40 to-transparent">
                      <div className="min-w-0">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-white/75 truncate">
                          {activeCard.issuer}
                        </p>
                        <p className="text-xs sm:text-sm font-semibold truncate">{activeCard.name}</p>
                      </div>
                      <Wifi className="w-4 h-4 rotate-90 text-white/85 shrink-0" aria-hidden="true" />
                    </div>
                  </div>

                  {/* BACK FACE (180° Rotated) */}
                  <div
                    className="absolute inset-0 rounded-[22px] overflow-hidden smart-backface-hidden shadow-[0_24px_60px_-15px_rgba(15,23,42,0.55)] border border-white/30 p-4 flex flex-col justify-between text-white"
                    style={{
                      transform: 'rotateY(180deg)',
                      background: activeCard.cardGradient,
                    }}
                  >
                    <div className="w-full h-7 -mx-4 px-4 bg-black/55 flex items-center justify-between text-[10px] tracking-widest uppercase text-white/75">
                      <span>{activeCard.network}</span>
                      <span>Zero CVV Stored</span>
                    </div>
                    <div className="space-y-1.5">
                      <p className={`text-sm font-bold bg-gradient-to-r ${activeCard.backHighlight} bg-clip-text text-transparent`}>
                        {activeCard.rewardBadge} · {activeCard.emiBadge}
                      </p>
                      <p className="text-[11px] leading-relaxed text-white/85 line-clamp-2">
                        {activeCard.tagline}
                      </p>
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-white/75">
                      <span className="inline-flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                        Non-custodial Vault
                      </span>
                      <span>Tap to flip back</span>
                    </div>
                  </div>
                </motion.div>
              </motion.div>
            </AnimatePresence>
          </motion.div>
        </div>

        {/* Floating Glass Stat Chips with Smooth Animated Swap */}
        <div className="relative z-10 grid grid-cols-2 gap-2 mt-2 mb-4">
          <div
            className="rounded-2xl px-3 py-2 bg-white/80 dark:bg-white/10 hairline-border text-left overflow-hidden"
            style={{
              WebkitBackdropFilter: 'blur(12px)',
              backdropFilter: 'blur(12px)',
            }}
          >
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[rgb(var(--text-tertiary))]">
              Optimised Yield
            </p>
            <motion.p
              key={`yield-${activeCard.id}`}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22 }}
              className="text-xs sm:text-sm font-bold bg-gradient-to-r from-sky-600 via-indigo-600 to-fuchsia-600 dark:from-sky-400 dark:via-indigo-400 dark:to-fuchsia-400 bg-clip-text text-transparent"
            >
              {activeCard.rewardBadge}
            </motion.p>
          </div>
          <div
            className="rounded-2xl px-3 py-2 bg-white/80 dark:bg-white/10 hairline-border text-left overflow-hidden"
            style={{
              WebkitBackdropFilter: 'blur(12px)',
              backdropFilter: 'blur(12px)',
            }}
          >
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[rgb(var(--text-tertiary))]">
              Fee Intelligence
            </p>
            <motion.p
              key={`emi-${activeCard.id}`}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22 }}
              className="text-xs sm:text-sm font-bold text-emerald-600 dark:text-emerald-400"
            >
              {activeCard.emiBadge}
            </motion.p>
          </div>
        </div>

        {/* Colourful Card Switcher Pills */}
        <div className="relative z-10 flex flex-wrap items-center justify-center gap-1.5">
          {HERO_CARDS.map((card, idx) => {
            const active = idx === activeIndex
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => selectCard(idx)}
                aria-pressed={active}
                className={`inline-flex items-center gap-1.5 px-2.5 min-h-[32px] rounded-full text-[11px] font-semibold transition-all focus-ring ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950 shadow-sm scale-[1.03]'
                    : 'bg-white/75 dark:bg-white/10 text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))] hairline-border'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: card.swatch }}
                />
                <span>{card.name.split(' ')[0]}</span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
