import { versionedUrl } from './versionedUrl'

const DOWNLOADS = 6
const TIMEOUT_MS = 60000

/** Each successful write doubles as a checkpoint, even if the tab closes halfway through. */
export async function syncAssets(
  cache: Cache,
  base: string,
  versions: Readonly<Record<string, string>>,
  progress: (share: number) => void,
  canPrune: () => Promise<boolean>,
  keepOnDemand: ReadonlySet<string> = new Set(),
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
        // A deployment can replace an unversioned file while this tab still uses an older
        // manifest. Never store those new bytes under a previous release's hash.
        const version = new URL(url).searchParams.get('v')
        if (version && /^[0-9a-f]{12}$/.test(version)) {
          const hash = await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer())
          const prefix = Array.from(new Uint8Array(hash, 0, 6), (byte) => byte.toString(16).padStart(2, '0')).join('')
          if (prefix !== version) throw new Error('Asset changed during download: ' + url)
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
  const stale = [...existing].filter((url) => !wanted.has(url) && !keepOnDemand.has(url))
  if (stale.length && (await canPrune())) {
    for (const url of stale) await cache.delete(url)
  }
}
