import { CreditCard, Wifi } from 'lucide-react'
import styles from './WalletArtwork.module.css'

export function WalletArtwork() {
  return (
    <div className={styles.stage} aria-hidden="true">
      <div className={styles.rear} />
      <div className={styles.middle} />
      <div className={styles.front}>
        <div className={styles.engraving} />
        <div className={styles.wordmark}><CreditCard size={20} /> SmartCard</div>
        <div className={styles.chip} />
        <Wifi className={styles.contactless} size={21} />
        <div className={styles.signature}>SC</div>
      </div>
    </div>
  )
}
