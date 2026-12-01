/**
 * Keep decoded still thumbs alive across scroll / route revisits so the grid
 * does not flash-reload when tiles re-enter the viewport.
 */
const warm = new Map<string, HTMLImageElement>()

/** Record a browser-decoded image so revisits can paint without a blank frame. */
export function markStillWarm(url: string, el?: HTMLImageElement | null) {
  if (!url) return
  if (el && el.complete && el.naturalWidth > 0) {
    warm.set(url, el)
    return
  }
  if (stillIsWarm(url)) return
  const img = new Image()
  img.decoding = 'async'
  img.src = url
  warm.set(url, img)
}

export function warmStill(url: string): Promise<void> {
  if (!url) return Promise.resolve()
  const existing = warm.get(url)
  if (existing?.complete && existing.naturalWidth > 0) return Promise.resolve()

  return new Promise((resolve) => {
    const img = existing ?? new Image()
    img.decoding = 'async'
    const finish = () => resolve()
    img.onload = finish
    img.onerror = finish
    if (!existing) {
      warm.set(url, img)
      img.src = url
    } else if (img.complete) {
      finish()
    }
  })
}

export async function warmStills(
  urls: string[],
  onProgress?: (done: number, total: number) => void,
  concurrency = 6,
): Promise<void> {
  const list = urls.filter(Boolean)
  if (!list.length) {
    onProgress?.(1, 1)
    return
  }
  let done = 0
  let cursor = 0
  const workers = Array.from({ length: Math.min(concurrency, list.length) }, async () => {
    while (cursor < list.length) {
      const index = cursor
      cursor += 1
      const url = list[index]!
      await warmStill(url)
      done += 1
      onProgress?.(done, list.length)
    }
  })
  await Promise.all(workers)
}

export function stillIsWarm(url: string): boolean {
  const img = warm.get(url)
  return Boolean(img?.complete && img.naturalWidth > 0)
}
