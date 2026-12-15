'use client'

import { CardViewer } from '@/app/card-catalog/CardViewer'
import { cards } from '@/app/card-catalog/cards'
import React, { useEffect, useMemo, useState } from 'react'
import { Box, Layers, RotateCcw, Sparkles } from 'lucide-react'
import { WalletArtwork } from '@/components/layout/WalletArtwork'
import {
  SpatialCardCanvas,
  type SpatialCardPalette,
  type SpatialViewPreset,
} from '@/components/spatial/SpatialCardCanvas'
import {
  resolveEffectiveSpatialTier,
  useSpatialQualityStore,
  type SpatialQualityMode,
} from '@/lib/stores/spatialQualityStore'
import type { PaymentMethod } from '@/lib/types'

const PRESET_LABELS: { key: SpatialViewPreset; label: string }[] = [
  { key: 'perspective', label: 'Tilt' },
  { key: 'front', label: 'Front' },
  { key: 'edge', label: 'Edge' },
  { key: 'back', label: 'Flip' },
]

function buildPaletteForMethod(method?: PaymentMethod | null): SpatialCardPalette {
  const bankRaw = `${method?.bank?.name || ''} ${method?.bank?.short_name || ''} ${method?.nickname || ''}`.toLowerCase()
  const label = method?.nickname || method?.card_product?.name || 'SmartCard Titanium'
  const subtitle = method?.bank?.name || 'Universal Payment Rail'
  const base = {
    label,
    subtitle,
    last4: method?.last4 ?? null,
    network: method?.network ?? (method?.type ? method.type.replace('_', ' ') : 'TITANIUM 3D'),
  }

  if (bankRaw.includes('hdfc')) {
    return { ...base, primaryRgb: [0.08, 0.19, 0.36], secondaryRgb: [0.16, 0.36, 0.56], accentRgb: [0.42, 0.74, 0.96] }
  }
  if (bankRaw.includes('icici')) {
    return { ...base, primaryRgb: [0.35, 0.14, 0.12], secondaryRgb: [0.56, 0.25, 0.18], accentRgb: [0.95, 0.65, 0.38] }
  }
  if (bankRaw.includes('sbi')) {
    return { ...base, primaryRgb: [0.07, 0.25, 0.5], secondaryRgb: [0.14, 0.43, 0.68], accentRgb: [0.48, 0.84, 0.98] }
  }
  if (bankRaw.includes('axis')) {
    return { ...base, primaryRgb: [0.33, 0.09, 0.24], secondaryRgb: [0.5, 0.16, 0.34], accentRgb: [0.92, 0.52, 0.72] }
  }
  if (bankRaw.includes('infinia') || bankRaw.includes('emeralde') || bankRaw.includes('centurion')) {
    return { ...base, primaryRgb: [0.06, 0.07, 0.09], secondaryRgb: [0.16, 0.18, 0.22], accentRgb: [0.85, 0.74, 0.45] }
  }
  if (bankRaw.includes('apple')) {
    return { ...base, primaryRgb: [0.84, 0.86, 0.89], secondaryRgb: [0.93, 0.95, 0.97], accentRgb: [0.55, 0.62, 0.72] }
  }
  if (bankRaw.includes('chase') || bankRaw.includes('sapphire')) {
    return { ...base, primaryRgb: [0.05, 0.14, 0.34], secondaryRgb: [0.11, 0.28, 0.58], accentRgb: [0.46, 0.76, 1.0] }
  }
  if (bankRaw.includes('capital one') || bankRaw.includes('venture')) {
    return { ...base, primaryRgb: [0.08, 0.11, 0.18], secondaryRgb: [0.18, 0.25, 0.38], accentRgb: [0.32, 0.72, 0.92] }
  }
  if (bankRaw.includes('kotak') || bankRaw.includes('hsbc')) {
    return { ...base, primaryRgb: [0.42, 0.07, 0.11], secondaryRgb: [0.64, 0.13, 0.19], accentRgb: [0.98, 0.76, 0.78] }
  }
  if (bankRaw.includes('idfc') || bankRaw.includes('citi')) {
    return { ...base, primaryRgb: [0.26, 0.08, 0.16], secondaryRgb: [0.44, 0.14, 0.26], accentRgb: [0.94, 0.66, 0.76] }
  }
  if (bankRaw.includes('revolut') || bankRaw.includes('dbs')) {
    return { ...base, primaryRgb: [0.12, 0.13, 0.16], secondaryRgb: [0.26, 0.28, 0.34], accentRgb: [0.68, 0.74, 0.86] }
  }
  if (bankRaw.includes('rupay') || bankRaw.includes('upi')) {
    return { ...base, primaryRgb: [0.06, 0.28, 0.24], secondaryRgb: [0.12, 0.48, 0.42], accentRgb: [0.45, 0.92, 0.8] }
  }
  if (bankRaw.includes('amex') || bankRaw.includes('platinum')) {
    return { ...base, primaryRgb: [0.22, 0.29, 0.36], secondaryRgb: [0.44, 0.52, 0.58], accentRgb: [0.8, 0.88, 0.95] }
  }

  return {
    ...base,
    primaryRgb: [0.1, 0.24, 0.28],
    secondaryRgb: [0.22, 0.47, 0.47],
    accentRgb: [0.48, 0.88, 0.78],
  }
}

export function SpatialWalletStage({
  activeMethod,
  methodCount = 0,
}: {
  activeMethod?: PaymentMethod | null
  methodCount?: number
}) {
  const {
    qualityMode,
    capabilities,
    downgradedTier,
    measuredFps,
    hydrated,
    hydrate,
    setQualityMode,
    reportFrameBudget,
    resetDowngrade,
  } = useSpatialQualityStore()

  const [preset, setPreset] = useState<SpatialViewPreset>('perspective')
  const [contextFailed, setContextFailed] = useState(false)

  useEffect(() => {
    if (!hydrated) hydrate()
  }, [hydrated, hydrate])

  const effectiveTier = useMemo(() => {
    if (!hydrated || contextFailed) return 'off'
    return resolveEffectiveSpatialTier(qualityMode, capabilities, downgradedTier)
  }, [hydrated, contextFailed, qualityMode, capabilities, downgradedTier])

  const palette = useMemo(() => buildPaletteForMethod(activeMethod), [activeMethod])

  const cycleQualityMode = () => {
    const order: SpatialQualityMode[] = ['auto', 'high', 'balanced', 'off']
    const next = order[(order.indexOf(qualityMode) + 1) % order.length]
    setContextFailed(false)
    resetDowngrade()
    setQualityMode(next)
  }

  const rendererBadge =
    effectiveTier === 'off'
      ? contextFailed || !capabilities.webgl2Supported
        ? 'CSS 2.5D Fallback'
        : 'CSS 2.5D Layer'
      : effectiveTier === 'high'
        ? `WebGL2 High${measuredFps ? ` · ${measuredFps}fps` : ''}`
        : `WebGL2 Balanced${measuredFps ? ` · ${measuredFps}fps` : ''}`

  const productName = activeMethod?.card_product?.name ?? activeMethod?.nickname ?? ''
  const normalize = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '')
  const productKey = normalize(productName)
  const artwork = activeMethod?.type === 'CREDIT_CARD' && cards.find(card =>
    normalize(card.name) === productKey ||
    (card.id === 'amazon-pay-icici' && productKey === 'amazonpayicici'),
  )
  if (activeMethod && artwork) {
    return <CardViewer key={activeMethod.id} card={artwork} />
  }

  return (
    <div className="w-full space-y-2.5">
      <div
        data-spatial-renderer={effectiveTier === 'off' ? '2.5d-fallback' : 'webgl2'}
        className="relative w-full min-h-[210px] sm:min-h-[240px] flex items-center justify-center rounded-[22px] bg-black/15 border border-white/15 overflow-hidden"
      >
        {effectiveTier === 'off' ? (
          <div className="w-full py-2">
            <WalletArtwork
              label={palette.label}
              subtitle={palette.subtitle}
              last4={palette.last4}
              network={palette.network}
            />
          </div>
        ) : (
          <SpatialCardCanvas
            tier={effectiveTier}
            palette={palette}
            preset={preset}
            prefersReducedMotion={capabilities.prefersReducedMotion}
            onContextFallback={() => setContextFailed(true)}
            onFrameSample={reportFrameBudget}
            onPresetChange={setPreset}
          />
        )}
      </div>

      {/* Spatial Navigation Presets & Adaptive Graphics Quality Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/85">
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Spatial 3D camera viewpoints">
          {effectiveTier !== 'off' ? (
            <>
              {PRESET_LABELS.map((item) => {
                const active = preset === item.key
                return (
                  <button
                    key={item.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setPreset(item.key)}
                    className={`min-h-[32px] px-2.5 rounded-full font-medium transition-colors focus-ring ${
                      active
                        ? 'bg-white text-slate-900'
                        : 'bg-white/12 text-white hover:bg-white/22 border border-white/15'
                    }`}
                  >
                    {item.label}
                  </button>
                )
              })}
              <button
                type="button"
                aria-label="Reset 3D card angle"
                onClick={() => setPreset('perspective')}
                className="min-w-[32px] min-h-[32px] rounded-full bg-white/12 hover:bg-white/22 border border-white/15 inline-flex items-center justify-center focus-ring"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/15">
              <Layers className="w-3.5 h-3.5" aria-hidden="true" />
              {methodCount > 0 ? `${methodCount} method(s) in vault` : 'Lightweight 2.5D stack'}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={cycleQualityMode}
          aria-label={`Spatial graphics mode: ${qualityMode} (${rendererBadge}). Click to switch quality tier.`}
          className="min-h-[32px] inline-flex items-center gap-1.5 px-2.5 rounded-full bg-white/12 hover:bg-white/22 border border-white/20 text-white font-medium focus-ring"
        >
          {effectiveTier === 'off' ? (
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <Box className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span>{rendererBadge}</span>
          <span className="text-white/70">({qualityMode})</span>
        </button>
      </div>
    </div>
  )
}
