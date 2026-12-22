import styles from './Logo.module.css'

// Дизайн: Logo — синий квадрат с «J» и слово «jobflow». size="sm" — уменьшенный, для шапки.
// Это название продукта, его не переводим.
export function Logo({ size = 'md' }: { size?: 'md' | 'sm' }) {
  return (
    <span className={`${styles.logo} ${size === 'sm' ? styles.sm : ''}`}>
      <span className={styles.mark} aria-hidden>
        J
      </span>
      <span className={styles.word}>jobflow</span>
    </span>
  )
}
