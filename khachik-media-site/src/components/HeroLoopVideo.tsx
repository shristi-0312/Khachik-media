import { useEffect, useRef } from 'react'
import { HERO_CDN_URL, HERO_FALLBACK_URL, HERO_POSTER_URL } from '../media/cdn'

type Props = {
  className?: string
  /** Only the home hero should expose the boot preload hook. */
  boot?: boolean
}

/** Same looping home reel used wherever a full-bleed hero used to be a red placeholder. */
export function HeroLoopVideo({ className, boot = false }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    video.muted = true
    const tryPlay = () => {
      if (video.paused) void video.play().catch(() => {})
    }
    tryPlay()
    video.addEventListener('canplay', tryPlay)
    video.addEventListener('loadeddata', tryPlay)
    const onVisibility = () => {
      if (document.visibilityState === 'visible') tryPlay()
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('km-loader-done', tryPlay)
    return () => {
      video.removeEventListener('canplay', tryPlay)
      video.removeEventListener('loadeddata', tryPlay)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('km-loader-done', tryPlay)
    }
  }, [])

  return (
    <video
      ref={videoRef}
      className={className}
      data-boot-video={boot ? 'hero' : undefined}
      autoPlay
      muted
      loop
      playsInline
      preload="auto"
      poster={HERO_POSTER_URL}
      aria-hidden="true"
    >
      <source src={HERO_CDN_URL} type="video/mp4" />
      <source src={HERO_FALLBACK_URL} type="video/mp4" />
    </video>
  )
}
