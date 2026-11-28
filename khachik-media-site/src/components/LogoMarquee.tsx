import { FrameCorners } from './FrameCorners'
import styles from './LogoMarquee.module.css'

export function LogoMarquee() {
  return (
    <div className={styles.frame} aria-label="Client logos">
      <FrameCorners />
      <div className={styles.viewport}>
        <div className={styles.track}>
          <div className={styles.group}>
            <img
              className={styles.strip}
              src="/assets/logos/figma-logo-strip.svg"
              alt="Client logos: Ultrahuman, Amazon Music, Jack Daniel's and partners"
              draggable={false}
              decoding="async"
            />
            <img
              className={styles.strip}
              src="/assets/logos/figma-logo-strip.svg"
              alt=""
              aria-hidden="true"
              draggable={false}
              decoding="async"
            />
          </div>
          <div className={styles.group} aria-hidden="true">
            <img
              className={styles.strip}
              src="/assets/logos/figma-logo-strip.svg"
              alt=""
              draggable={false}
              decoding="async"
            />
            <img
              className={styles.strip}
              src="/assets/logos/figma-logo-strip.svg"
              alt=""
              draggable={false}
              decoding="async"
            />
          </div>
        </div>
      </div>
    </div>
  )
}

