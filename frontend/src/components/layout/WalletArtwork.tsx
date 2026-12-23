import { CreditCard, Wifi } from 'lucide-react'
import styles from './WalletArtwork.module.css'

export interface WalletArtworkProps {
  label?: string
  subtitle?: string
  last4?: string | null
  network?: string | null
}

export function WalletArtwork({ label, subtitle, last4, network }: WalletArtworkProps = {}) {
  const displayLabel = label?.trim() || 'SmartCard'
  const displaySignature = (network?.trim() || 'SC').slice(0, 6).toUpperCase()

  return (
    <div
      className={styles.stage}
      data-spatial-fallback="2.5d"
      role="img"
      aria-label={
        last4
          ? `${displayLabel} card ending in ${last4} (2.5D wallet preview)`
          : `${displayLabel} 2.5D wallet card stack`
      }
    >
      <div className={styles.rear} aria-hidden="true" />
      <div className={styles.middle} aria-hidden="true" />
      <div className={styles.front}>
        <div className={styles.engraving} aria-hidden="true" />
        <div className={styles.wordmark}>
          <CreditCard size={20} aria-hidden="true" />
          <span className={styles.wordmarkText}>{displayLabel}</span>
        </div>
        {subtitle && <div className={styles.subtitle}>{subtitle}</div>}
        <div className={styles.chip} aria-hidden="true" />
        <Wifi className={styles.contactless} size={21} aria-hidden="true" />
        {last4 && <div className={styles.last4}>•••• {last4}</div>}
        <div className={styles.signature} aria-hidden="true">
          {displaySignature}
        </div>
      </div>
    </div>
  )
}
