'use client'

import React, { useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import { WalletArtwork } from '@/components/layout/WalletArtwork'

const WalletScene = dynamic(() => import('./WalletScene'), { ssr: false })

type Capability = 'pending' | 'webgl' | 'css'

/** Real WebGL needs a context, and a device that is not asking us to save data. */
function detect(): Capability {
  try {
    const nav = navigator as Navigator & { connection?: { saveData?: boolean } }
    if (nav.connection?.saveData) return 'css'
    const probe = document.createElement('canvas')
    const gl = probe.getContext('webgl2') || probe.getContext('webgl')
    return gl ? 'webgl' : 'css'
  } catch {
    return 'css'
  }
}

/**
 * Three.js wallet stack with a pointer-responsive physical material. Falls back to the
 * CSS artwork when WebGL is unavailable. Motion is disabled (static frame) when the
 * visitor prefers reduced motion, and the scene pauses while off-screen or in a hidden tab.
 */
export function WalletArtwork3D() {
  const [mode, setMode] = useState<Capability>('pending')
  const [animate, setAnimate] = useState(true)
  const [visible, setVisible] = useState(true)
  const host = React.useRef<HTMLDivElement>(null)

  useEffect(() => {
    setMode(detect())
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => setAnimate(!mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])

  useEffect(() => {
    const node = host.current
    if (!node || !('IntersectionObserver' in window)) return
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.05 })
    io.observe(node)
    return () => io.disconnect()
  }, [mode])

  if (mode !== 'webgl') return <WalletArtwork />

  return (
    <div ref={host} className="relative w-full" style={{ aspectRatio: '1.25' }} aria-hidden="true">
      {visible && <WalletScene animate={animate} />}
    </div>
  )
}
