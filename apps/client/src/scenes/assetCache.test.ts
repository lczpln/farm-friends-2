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
  await syncAssets(cache, base, versions, progress)
  expect(progress.mock.calls).toEqual([[0.5], [1]])
  expect(files).toEqual(new Set([map, current]))
  await syncAssets(cache, base, versions, progress)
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
  await expect(syncAssets(cache, base, next, vi.fn())).rejects.toThrow()
  expect(files).toEqual(new Set([old, map, base + 'assets/song.m4a?v=music']))
  fetch.mockClear().mockResolvedValue(new Response('new'))
  await syncAssets(cache, base, next, vi.fn())
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(files.has(old)).toBe(false)
})
