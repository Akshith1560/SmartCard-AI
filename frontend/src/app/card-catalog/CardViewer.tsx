'use client'

import { useRef, type CSSProperties } from 'react'
import Image from 'next/image'
import type { cards } from './cards'
import styles from './viewer.module.css'

type CatalogCard = typeof cards[number]

const views = [
  { label: 'Front', pitch: 0, yaw: 0 },
  { label: 'Back', pitch: 0, yaw: 180 },
  { label: 'Top', pitch: -90, yaw: 0 },
  { label: 'Bottom', pitch: 90, yaw: 0 },
  { label: 'Left', pitch: 0, yaw: 90 },
  { label: 'Right', pitch: 0, yaw: -90 },
]

export function CardViewer({ card }: { card: CatalogCard }) {
  const model = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: number; x: number; y: number; pitch: number; yaw: number } | null>(null)
  const angle = useRef({ pitch: 0, yaw: 0 })

  function rotate(pitch: number, yaw: number) {
    angle.current = { pitch: pitch % 360, yaw: yaw % 360 }
    model.current?.style.setProperty('--pitch', `${angle.current.pitch}deg`)
    model.current?.style.setProperty('--yaw', `${angle.current.yaw}deg`)
  }

  return (
    <figure className="space-y-3">
      <div
        role="group"
        aria-label={`Rotate ${card.name} card preview`}
        aria-describedby={`${card.id}-viewer-help`}
        tabIndex={0}
        className={`${styles.stage} focus-ring`}
        onKeyDown={event => {
          const { pitch, yaw } = angle.current
          switch (event.key) {
            case 'ArrowLeft': rotate(pitch, yaw - 12); break
            case 'ArrowRight': rotate(pitch, yaw + 12); break
            case 'ArrowUp': rotate(pitch + 12, yaw); break
            case 'ArrowDown': rotate(pitch - 12, yaw); break
            case 'Home': rotate(0, 0); break
            default: return
          }
          event.preventDefault()
        }}
        onPointerDown={event => {
          if (!event.isPrimary || event.button !== 0) return
          drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, ...angle.current }
          event.currentTarget.setPointerCapture(event.pointerId)
        }}
        onPointerMove={event => {
          const start = drag.current
          if (start?.id !== event.pointerId) return
          rotate(start.pitch - (event.clientY - start.y) * .45, start.yaw + (event.clientX - start.x) * .55)
        }}
        onLostPointerCapture={() => { drag.current = null }}
        onPointerCancel={() => { drag.current = null }}
        onPointerUp={() => { drag.current = null }}
      >
        <div ref={model} className={styles.model} style={{ '--finish': card.finish } as CSSProperties}>
          <div className={styles.back} data-card-back={card.id} aria-hidden="true">
            <span className={styles.stripe} />
            <span className={styles.signature} />
            <span className={styles.backBrand}>{card.name}</span>
          </div>
          <span className={styles.top} aria-hidden="true" />
          <span className={styles.bottom} aria-hidden="true" />
          <span className={styles.left} aria-hidden="true" />
          <span className={styles.right} aria-hidden="true" />
          <Image unoptimized className={styles.face} src={`/card-art/${card.id}.png`} alt={`${card.issuer} ${card.name} issuer artwork`} fill sizes="340px" draggable={false} />
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={`${card.name} viewing angles`}>
        {views.map(view => (
          <button key={view.label} type="button" className="liquid-surface min-h-11 rounded-full px-3 text-xs font-semibold focus-ring"
            onClick={() => rotate(view.pitch, view.yaw)}>{view.label}</button>
        ))}
      </div>
      <p id={`${card.id}-viewer-help`} className="text-xs">Drag or use the arrow keys to rotate in any direction. Home returns to the front.</p>
      <figcaption className="text-xs text-[rgb(var(--text-secondary))]">{card.artworkNote} Back, edges, and finish are illustrative. <a className="underline" href={card.artwork}>Image source</a></figcaption>
    </figure>
  )
}
