import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { expect, it, vi } from 'vitest'

const scope = 'https://example.org/jogar/'
const source = readFileSync(new URL('../../public/sw.js', import.meta.url), 'utf8')
const version = createHash('sha256').update('track').digest('hex').slice(0, 12)
const url = scope + 'assets/audio/music/mina_entrada.m4a?v=' + version

function worker() {
  const files = new Map<string, Response>()
  const fetch = vi.fn(async () => new Response('track'))
  const put = vi.fn(async (key: string, response: Response) => {
    files.set(key, response)
  })
  const caches = { match: async (key: string) => files.get(key)?.clone(), open: async () => ({ put }) }
  const self = { registration: { scope }, addEventListener: vi.fn() }
  const serve = runInNewContext(source + '\nserve', { self, caches, fetch, crypto, URL, Response }) as (
    request: Request,
  ) => Promise<Response>
  return { serve, fetch, put }
}

it('stores the first full song for an offline replay and byte-range request', async () => {
  const { serve, fetch, put } = worker()
  expect(await (await serve(new Request(url))).text()).toBe('track')
  expect(put).toHaveBeenCalledOnce()
  fetch.mockRejectedValue(new Error('offline'))
  expect(await (await serve(new Request(url))).text()).toBe('track')
  const range = await serve(new Request(url, { headers: { Range: 'bytes=1-3' } }))
  expect(range.status).toBe(206)
  expect(await range.text()).toBe('rac')
  expect(fetch).toHaveBeenCalledOnce()
})

it('never stores old-release or partial bytes and still plays with a full cache', async () => {
  const { serve, fetch, put } = worker()
  fetch.mockResolvedValueOnce(new Response('new export')).mockResolvedValueOnce(new Response('track', { status: 206 }))
  await serve(new Request(url))
  await serve(new Request(url))
  expect(put).not.toHaveBeenCalled()
  put.mockRejectedValueOnce(new Error('quota'))
  expect(await (await serve(new Request(url))).text()).toBe('track')
  expect(put).toHaveBeenCalledOnce()
})
