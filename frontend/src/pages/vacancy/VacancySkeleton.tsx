import { SkeletonBar } from '../../components/ui/Skeleton'
import styles from './VacancyPage.module.css'

// Загрузка S06: серые полоски на месте заголовка, кнопок и описания
export function VacancySkeleton() {
  return (
    <div aria-busy="true">
      <section className={styles.hero}>
        <div className={styles.heroInner} aria-hidden>
          <div className={styles.skeletonHead}>
            <SkeletonBar width="80%" height={28} />
            <SkeletonBar width="55%" height={16} />
            <SkeletonBar width="45%" height={22} />
            <div className={styles.skeletonInline}>
              <SkeletonBar width={96} height={24} />
              <SkeletonBar width={104} height={24} />
            </div>
          </div>
          <div className={styles.skeletonActions}>
            <SkeletonBar width="100%" height={48} />
            <SkeletonBar width="100%" height={48} />
          </div>
        </div>
      </section>
      <div className={styles.content} aria-hidden>
        <div className={styles.main}>
          <SkeletonBar width={120} height={20} />
          <SkeletonBar width="100%" height={14} />
          <SkeletonBar width="92%" height={14} />
          <SkeletonBar width="96%" height={14} />
          <SkeletonBar width="60%" height={14} />
        </div>
      </div>
    </div>
  )
}
