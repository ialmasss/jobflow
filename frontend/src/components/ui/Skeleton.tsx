import styles from './Skeleton.module.css'

// Скелетоны — серые полоски на месте карточек, пока идёт загрузка.
// Для экранных дикторов вся группа помечается aria-busy у списка на экране, сами полоски скрыты.

// Одна серая полоска — для своих скелетонов на экранах (S06, S07, S08)
export function SkeletonBar({ width, height }: { width: number | string; height: number }) {
  return <span className={styles.bar} style={{ width, height }} />
}

// Дизайн: Skeleton Row — заглушка для Vacancy Row (mobile)
export function SkeletonRow() {
  return (
    <div className={styles.row} aria-hidden>
      <SkeletonBar width={240} height={16} />
      <SkeletonBar width={150} height={14} />
      <SkeletonBar width={180} height={12} />
      <div className={styles.inline}>
        <SkeletonBar width={48} height={20} />
        <SkeletonBar width={64} height={12} />
      </div>
    </div>
  )
}

// Дизайн: Skeleton Card — заглушка для Vacancy Card (desktop)
export function SkeletonCard() {
  return (
    <div className={styles.card} aria-hidden>
      <SkeletonBar width={320} height={18} />
      <SkeletonBar width={180} height={16} />
      <SkeletonBar width={260} height={14} />
      <div className={styles.inline}>
        <SkeletonBar width={56} height={26} />
        <SkeletonBar width={64} height={26} />
        <SkeletonBar width={88} height={26} />
      </div>
    </div>
  )
}
