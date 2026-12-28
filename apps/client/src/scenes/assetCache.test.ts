import { afterEach, expect, it, vi } from 'vitest'
import { syncAssets } from './assetCache'

const base = 'https://example.org/jogar/'
const versions = { 'assets/hen.png': 'new', 'maps/farm.tmj': 'same', 'sw.js': 'ignored' }
const old = base + 'assets/hen.png?v=old'
const current = base + 'assets/hen.png?v=new'
const map = base + 'maps/farm.tmj?v=same'

function storage() {
  const files = new Set([old, map])
  const cache = {
    keys: async () => [...files].map((url) => new Request(url)),
    put: async (url: string) => {
      files.add(url)
    },
    delete: async (url: string) => files.delete(url),
  } as unknown as Cache
  return { cache, files }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

it('updates just the changed asset and reuses the entire set on the next launch', async () => {
  const { cache, files } = storage()
  const fetch = vi.fn(async () => new Response('new'))
  vi.stubGlobal('fetch', fetch)
  const progress = vi.fn()
  await syncAssets(cache, base, versions, progress, async () => true)
  expect(progress.mock.calls).toEqual([[0.5], [1]])
  expect(files).toEqual(new Set([map, current]))
  await syncAssets(cache, base, versions, progress, async () => true)
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(fetch).toHaveBeenCalledWith(current, expect.anything())
})

it('keeps old files and successful downloads on failure, then resumes only missing files', async () => {
  const { cache, files } = storage()
  const next = { ...versions, 'assets/song.m4a': 'music' }
  const fetch = vi.fn(async (url: string) =>
    url === current ? new Response('', { status: 503 }) : new Response('music'),
  )
  vi.stubGlobal('fetch', fetch)
  await expect(syncAssets(cache, base, next, vi.fn(), async () => true)).rejects.toThrow()
  expect(files).toEqual(new Set([old, map, base + 'assets/song.m4a?v=music']))
  fetch.mockClear().mockResolvedValue(new Response('new'))
  await syncAssets(cache, base, next, vi.fn(), async () => true)
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(files.has(old)).toBe(false)
})

it('preserves files outside a stale or shared tab’s view of the release', async () => {
  const { cache, files } = storage()
  vi.stubGlobal('fetch', async () => new Response('new'))
  await syncAssets(cache, base, versions, vi.fn(), async () => false)
  expect(files).toEqual(new Set([old, map, current]))
})

it('rejects a changed response before it can poison a previous release URL', async () => {
  const { cache, files } = storage()
  vi.stubGlobal('fetch', async () => new Response('not the expected content'))
  await expect(
    syncAssets(cache, base, { 'assets/hen.png': 'e3b0c44298fc' }, vi.fn(), async () => true),
  ).rejects.toThrow('Asset changed')
  expect(files).toEqual(new Set([old, map]))
})

it('handles a quota failure without announcing completion or pruning other files', async () => {
  const { cache, files } = storage()
  vi.stubGlobal('fetch', async () => new Response('new'))
  cache.put = async () => {
    throw new DOMException('Full', 'QuotaExceededError')
  }
  const progress = vi.fn()
  await expect(syncAssets(cache, base, versions, progress, async () => true)).rejects.toThrow('Full')
  expect(progress.mock.calls).toEqual([[0.5]])
  expect(files).toEqual(new Set([old, map]))
})

it('retains played music across launches without installing unvisited cues or keeping old versions', async () => {
  const { cache, files } = storage()
  const song = base + 'assets/audio/music/mina_entrada.m4a?v='
  files.add(song + 'old').add(song + 'new')
  const keep = new Set([song + 'new', base + 'assets/audio/music/mina_cristais.m4a?v=new'])
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  await syncAssets(cache, base, { 'maps/farm.tmj': 'same' }, vi.fn(), async () => true, keep)
  expect(files).toEqual(new Set([map, song + 'new']))
  expect(fetch).not.toHaveBeenCalled()
})
