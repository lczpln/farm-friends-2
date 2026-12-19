import { fileURLToPath } from 'node:url'
import { entryNotice } from './entryNotice'
import { runInNewContext } from 'node:vm'
import { expect, it, vi } from 'vitest'

const { worker: script, download } = entryNotice(fileURLToPath(new URL('../public/', import.meta.url)))
const scope = 'https://example.org/jogar/'
function worker(anotherTab = false) {
  const listeners: Record<string, (event: unknown) => void> = {}
  const self = {
    registration: { scope },
    clients: { matchAll: async () => (anotherTab ? [{ url: scope, id: 'other' }] : []) },
    addEventListener: (name: string, callback: (event: unknown) => void) => {
      listeners[name] = callback
    },
  }
  const match = vi.fn(
    async () => new Response('0123456789', { headers: { 'content-type': 'audio/ogg', 'content-encoding': 'gzip' } }),
  )
  const fetch = vi.fn(async () => new Response('current'))
  runInNewContext(script, { self, URL, caches: { match }, Response, fetch })
  return {
    match,
    fetch,
    read(path: string, range?: string) {
      let response: Promise<Response> | undefined
      const request = new Request(new URL(path, scope), { headers: range ? { range } : {} })
      listeners.fetch!({
        request,
        respondWith: (job: Promise<Response>) => {
          response = job
        },
      })
      return response
    },
    navigate() {
      let response: Promise<Response> | undefined
      listeners.fetch!({
        request: { url: scope, method: 'GET', mode: 'navigate' },
        respondWith: (job: Promise<Response>) => {
          response = job
        },
      })
      return response
    },
    async prune(revision: string) {
      let job: Promise<void> | undefined
      const postMessage = vi.fn()
      listeners.message!({
        source: { id: 'tab' },
        ports: [{ postMessage }],
        data: { type: 'check-release', revision },
        waitUntil: (work: Promise<void>) => {
          job = work
        },
      })
      await job
      return postMessage.mock.calls[0]![0]
    },
  }
}

it('allows pruning only from a current launch with no other game tab', async () => {
  expect(await worker().prune('current')).toBe(true)
  expect(await worker().prune('previous')).toBe(false)
  expect(await worker(true).prune('current')).toBe(false)
})
it('bypasses requests outside versioned static game files', () => {
  const sw = worker()
  for (const path of [
    '/api/profile?v=x',
    '/api/login',
    'assets/file',
    'https://example.org/other/assets/file?v=a',
    'https://example.net/jogar/assets/file?v=a',
  ])
    expect(sw.read(path)).toBeUndefined()
  expect(sw.match).not.toHaveBeenCalled()
})
it.each([
  ['bytes=2-4', '234'],
  ['bytes=8-', '89'],
  ['bytes=-4', '6789'],
  ['bytes=9-12', '9'],
])('answers %s from a complete cached track', async (range, expected) => {
  const sw = worker()
  const r = await sw.read('assets/audio/song.ogg?v=1', range)
  expect(r?.status).toBe(206)
  expect(r?.headers.get('content-length')).toBe(String(expected.length))
  expect(r?.headers.get('content-encoding')).toBeNull()
  expect(r?.headers.get('content-type')).toBe('audio/ogg')
  expect(await r?.text()).toBe(expected)
  expect(sw.fetch).not.toHaveBeenCalled()
})
it('rejects an out-of-bounds range', async () => {
  const r = await worker().read('assets/audio/song.ogg?v=1', 'bytes=10-')
  expect(r?.status).toBe(416)
  expect(r?.headers.get('content-range')).toBe('bytes */10')
})

it('keeps the worker retry control usable without storage or a network', async () => {
  const sw = worker()
  sw.match.mockRejectedValueOnce(new Error('Storage blocked'))
  sw.fetch.mockRejectedValueOnce(new Error('Offline'))
  const response = await sw.navigate()
  expect(response?.status).toBe(503)
  const html = await response!.text()
  expect(html).toContain('alt="Sem conexão"')
  expect(html).toContain('href="./"')
  expect(html).toContain('alt="Tentar de novo"')
  expect(html).not.toContain('assets/')
  expect(html).toContain('src="data:image/png;base64,')
})

it('includes named native controls for retry and play without a complete download', () => {
  expect(download).toContain('method="dialog"')
  expect(download).toContain('value="retry"')
  expect(download).toContain('value="skip"')
  expect(download).toContain('alt="Tentar de novo"')
  expect(download).toContain('alt="Jogar sem baixar"')
})
