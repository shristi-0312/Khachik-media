import { useEffect, useState } from 'react'
import { apiConfigured, fetchMedia, type ApiMediaItem } from '../api/client'
import { Artboard } from '../components/Artboard'
import { ContactStrip } from '../components/ContactStrip'
import { Footer } from '../components/Footer'
import { Header } from '../components/Header'
import { ResponsiveStill } from '../components/ResponsiveStill'
import { preloadStillLinks, stillDisplayUrl } from '../media/cdn'
import { markStillWarm, stillIsWarm, warmStills } from '../media/stillCache'
import styles from './StillsPage.module.css'

const INTRO =
  'Khachik is a media production agency for events, artists and short-form content. We help brands turn moments into stories their audience remembers and shares.'

/** Above-fold eager count — never flip the whole grid to eager. */
const EAGER_COUNT = 8
/** Warm a little beyond the fold in the background; rest loads via native lazy. */
const IDLE_WARM_COUNT = 16

const ORDER_KEY = 'km-stills-order'
const ORDER_FP_KEY = 'km-stills-fp'

/** Session-stable list so back-navigation does not blank the masonry. */
let stillsSession: ApiMediaItem[] | null = null

function displayKey(item: ApiMediaItem): string {
  return item.thumbUrl || stillDisplayUrl(item.url)
}

function readyMapFor(items: ApiMediaItem[]): Record<string, true> {
  const next: Record<string, true> = {}
  for (const item of items) {
    const key = displayKey(item)
    if (stillIsWarm(key)) next[key] = true
  }
  return next
}

function shuffleItems<T>(list: T[]): T[] {
  const next = list.slice()
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    const tmp = next[i]!
    next[i] = next[j]!
    next[j] = tmp
  }
  return next
}

function libraryFingerprint(images: ApiMediaItem[]): string {
  return images
    .map((i) => i.id)
    .slice()
    .sort()
    .join(',')
}

/**
 * Keep a stable random order while browsing.
 * When admin adds/removes stills (fingerprint changes), reshuffle the full set
 * so new uploads appear in a fresh randomized order with the rest.
 */
function orderForSession(images: ApiMediaItem[]): ApiMediaItem[] {
  const fingerprint = libraryFingerprint(images)
  try {
    if (sessionStorage.getItem(ORDER_FP_KEY) === fingerprint) {
      const order = JSON.parse(sessionStorage.getItem(ORDER_KEY) || '[]') as string[]
      const byId = new Map(images.map((i) => [i.id, i]))
      const ordered = order
        .map((id) => byId.get(id))
        .filter((item): item is ApiMediaItem => Boolean(item))
      if (ordered.length === images.length) return ordered
    }
  } catch {
    /* ignore */
  }

  const shuffled = shuffleItems(images)
  try {
    sessionStorage.setItem(ORDER_FP_KEY, fingerprint)
    sessionStorage.setItem(ORDER_KEY, JSON.stringify(shuffled.map((i) => i.id)))
  } catch {
    /* ignore */
  }
  return shuffled
}

export function StillsPage() {
  const [items, setItems] = useState<ApiMediaItem[]>(() => stillsSession ?? [])
  const [ready, setReady] = useState<Record<string, true>>(() =>
    readyMapFor(stillsSession ?? []),
  )
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    if (!apiConfigured()) {
      setLoadError('Media library is not configured.')
      return
    }

    let cancelled = false
    let removePreloads = () => {}

    const warmBand = (images: ApiMediaItem[]) => {
      const keys = images.map(displayKey)
      removePreloads()
      removePreloads = preloadStillLinks(keys, EAGER_COUNT)

      const priority = keys.slice(0, EAGER_COUNT)
      void warmStills(priority).then(() => {
        if (cancelled) return
        setReady((prev) => {
          const next = { ...prev }
          for (const key of priority) next[key] = true
          return next
        })
      })

      const idle = keys.slice(EAGER_COUNT, IDLE_WARM_COUNT)
      if (!idle.length) return
      const warmIdle = () => {
        if (cancelled) return
        void warmStills(idle).then(() => {
          if (cancelled) return
          setReady((prev) => {
            const next = { ...prev }
            for (const key of idle) next[key] = true
            return next
          })
        })
      }
      if (typeof window.requestIdleCallback === 'function') {
        window.requestIdleCallback(warmIdle, { timeout: 1800 })
      } else {
        window.setTimeout(warmIdle, 400)
      }
    }

    const applyLibrary = (data: ApiMediaItem[]) => {
      const images = orderForSession(
        data.filter((i) => i.mediaType === 'image' && i.url),
      )
      const prevFp = stillsSession ? libraryFingerprint(stillsSession) : ''
      const nextFp = libraryFingerprint(images)
      stillsSession = images
      setItems(images)
      setLoadError('')
      setReady((prev) => ({ ...prev, ...readyMapFor(images) }))
      // Only re-warm when membership changed (new uploads / removals).
      if (prevFp !== nextFp) warmBand(images)
      else if (!prevFp) warmBand(images)
    }

    const load = async (bypassCache: boolean) => {
      try {
        const data = await fetchMedia('stills', { bypassCache })
        if (cancelled) return
        applyLibrary(data)
      } catch {
        if (!cancelled && !stillsSession?.length) {
          setLoadError('Could not load stills. Check your connection and try again.')
        }
      }
    }

    // Always revalidate stills so new admin uploads get a fresh random order.
    void load(true)

    const onVisible = () => {
      if (document.visibilityState === 'visible') void load(true)
    }
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      cancelled = true
      removePreloads()
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])

  return (
    <Artboard>
      <div className={styles.page}>
        <Header active="stills" variant="solid" />

        <section className={styles.intro}>
          <p className={styles.eyebrow}>Photography</p>
          <div className={styles.introRow}>
            <h1 className={styles.title}>Stills</h1>
            <p className={styles.body}>{INTRO}</p>
          </div>
        </section>

        {loadError && !items.length ? (
          <p className={styles.loadError} role="alert">
            {loadError}
          </p>
        ) : null}

        <section className={styles.masonry} aria-label="Still photography">
          {items.map((item, i) => {
            const key = displayKey(item)
            const isReady = Boolean(ready[key])
            const eager = i < EAGER_COUNT
            return (
              <div key={item.id || key} className={styles.tile}>
                <ResponsiveStill
                  url={item.url}
                  thumbUrl={item.thumbUrl}
                  srcset={item.srcset}
                  sizes="(max-width: 719px) 100vw, (max-width: 1023px) 50vw, 25vw"
                  loading={eager ? 'eager' : 'lazy'}
                  fetchPriority={i < 2 ? 'high' : i < 4 ? 'auto' : 'low'}
                  className={isReady ? styles.shown : styles.pending}
                  onLoad={() => {
                    markStillWarm(key)
                    setReady((prev) => (prev[key] ? prev : { ...prev, [key]: true }))
                  }}
                  imgRef={(el) => {
                    if (!el) return
                    if (el.complete && el.naturalWidth > 0) {
                      markStillWarm(key, el)
                      setReady((prev) => (prev[key] ? prev : { ...prev, [key]: true }))
                    }
                  }}
                />
              </div>
            )
          })}
        </section>

        <section className={styles.bottom}>
          <ContactStrip />
          <div className={styles.footerWrap}>
            <Footer />
          </div>
        </section>
      </div>
    </Artboard>
  )
}
