import { describe, expect, it } from 'vitest'
import { BakeQueue } from './BakeQueue'

/** A queue whose bakes end when told to, and the order they started in. */
function makeQueue() {
  const queue = new BakeQueue<string>()
  const started: string[] = []
  const end = new Map<string, (failed?: Error) => void>()
  const ask = (look: string, wanted = () => true) =>
    queue.add(
      look,
      () => {
        started.push(look)
        return new Promise((done, fail) => end.set(look, (failed) => (failed ? fail(failed) : done(look))))
      },
      wanted,
    )
  return { queue, started, ask, end: (look: string, failed?: Error) => end.get(look)!(failed) }
}
/** Lets every settled promise go on. */
const settle = () => new Promise((done) => setTimeout(done))

describe('BakeQueue', () => {
  it('bakes one at a time and skips the looks a newer pick replaced', async () => {
    const { queue, started, ask, end } = makeQueue()
    let picked = 'azul'
    const pick = (look: string) => ((picked = look), ask(look, () => picked === look))
    const looks = [ask('azul'), pick('verde'), pick('creme'), pick('preto')]
    await settle()
    expect(started).toEqual(['azul'])
    expect(queue.size).toBe(4)

    end('azul')
    await settle()
    expect(started).toEqual(['azul', 'preto'])
    end('preto')
    expect(await Promise.all(looks)).toEqual(['azul', undefined, undefined, 'preto'])
    expect(queue.size).toBe(0)
  })

  it('bakes a look once for all who ask for it, while any of them still wants it', async () => {
    const { started, ask, end } = makeQueue()
    const looks = [ask('azul', () => false), ask('azul')]
    await settle()
    end('azul')
    expect(await Promise.all(looks)).toEqual(['azul', 'azul'])
    expect(started).toEqual(['azul'])
  })

  it('goes on after a bake that failed', async () => {
    const { ask, end } = makeQueue()
    const broken = expect(ask('azul')).rejects.toThrow('no sheet')
    const next = ask('verde')
    await settle()
    end('azul', new Error('no sheet'))
    await broken
    await settle()
    end('verde')
    expect(await next).toBe('verde')
  })
})
