import { describe, expect, it, vi } from 'vitest'
import { keepScreenAwake } from './screenAwake'

async function setup(request = vi.fn(() => Promise.resolve({ released: false }))) {
  const listeners = new Map<string, () => void>()
  const doc = {
    visibilityState: 'visible',
    addEventListener: (type: string, listener: () => void) => listeners.set(type, listener),
  }
  keepScreenAwake({ request }, doc as unknown as Document)
  const fire = async (type: string) => {
    listeners.get(type)?.()
    await new Promise((done) => setTimeout(done))
  }
  await fire('nothing')
  return { request, doc, fire }
}

describe('keepScreenAwake', () => {
  it('holds one lock from the start, however much the player touches', async () => {
    const { request, fire } = await setup()
    await fire('pointerdown')
    await fire('touchend')
    expect(request).toHaveBeenCalledOnce()
  })

  it('takes the lock again as the page comes back, never while it is hidden', async () => {
    const lock = { released: false }
    const { request, doc, fire } = await setup(vi.fn(() => Promise.resolve(lock)))
    lock.released = true
    doc.visibilityState = 'hidden'
    await fire('visibilitychange')
    expect(request).toHaveBeenCalledOnce()
    doc.visibilityState = 'visible'
    await fire('visibilitychange')
    expect(request).toHaveBeenCalledTimes(2)
  })

  it('asks again at the next touch after a refusal', async () => {
    const request = vi.fn(() => Promise.resolve({ released: false }))
    request.mockRejectedValueOnce(new Error('NotAllowedError'))
    const { fire } = await setup(request)
    await fire('pointerdown')
    await fire('pointerdown')
    expect(request).toHaveBeenCalledTimes(2)
  })
})
