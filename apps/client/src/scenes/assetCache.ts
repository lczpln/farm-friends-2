import { versionedUrl } from './versionedUrl'

const DOWNLOADS = 6
const TIMEOUT_MS = 60000

/** Each successful write doubles as a checkpoint, even if the tab closes halfway through. */
export async function syncAssets(
  cache: Cache,
  base: string,
  versions: Readonly<Record<string, string>>,
  progress: (share: number) => void,
): Promise<void> {
  const wanted = new Set(
    Object.keys(versions)
      .filter((path) => path.startsWith('assets/') || path.startsWith('maps/'))
      .map((path) => new URL(versionedUrl(path, versions), base).href),
  )
  const existing = new Set((await cache.keys()).map((request) => request.url))
  const pending = [...wanted].filter((url) => !existing.has(url))
  let done = wanted.size - pending.length
  if (wanted.size) progress(done / wanted.size)
  let failed = false
  async function download() {
    while (!failed) {
      const url = pending.pop()
      if (!url) return
      const timer = new AbortController()
      const timeout = setTimeout(() => timer.abort(), TIMEOUT_MS)
      try {
        const response = await fetch(url, { signal: timer.signal, cache: 'force-cache', redirect: 'error' })
        if (response.status !== 200 || response.headers.get('content-type')?.includes('text/html')) {
          throw new Error('Invalid asset: ' + url)
        }
        await cache.put(url, response)
        progress(++done / wanted.size)
      } catch (error) {
        failed = true
        throw error
      } finally {
        clearTimeout(timeout)
      }
    }
  }
  const results = await Promise.allSettled(Array.from({ length: DOWNLOADS }, download))
  for (const result of results) if (result.status === 'rejected') throw result.reason
  // Only discard old versions after all replacements have been stored.
  for (const url of existing) if (!wanted.has(url)) await cache.delete(url)
}
