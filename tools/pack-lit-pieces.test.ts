import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PNG } from 'pngjs'
import { expect, it } from 'vitest'
import { packLitPieces } from './pack-lit-pieces'

it('keeps colour, normals and pivots aligned when a second page is needed', () => {
  const root = mkdtempSync(join(tmpdir(), 'lit-pieces-'))
  try {
    const dir = join(root, 'phaser')
    mkdirSync(dir)
    const file = {
      type: 'atlas',
      key: 'pecas_luz',
      atlasURL: 'phaser/pecas.json',
      textureURL: 'phaser/c.png',
      normalMap: 'phaser/n.png',
    }
    const pack = join(dir, 'pack.json')
    writeFileSync(pack, JSON.stringify({ atelier: { files: [file] } }))
    const make = (x: number) => ({ frame: { x, y: 0, w: 3, h: 2 }, pivot: { x: 0.5, y: 1 } })
    writeFileSync(join(dir, 'pecas.json'), JSON.stringify({ frames: { a: make(0), b: make(3) } }))
    for (const [name, value] of [
      ['c', 4],
      ['n', 9],
    ] as const) {
      const source = new PNG({ width: 6, height: 2 })
      for (let i = 0; i < source.data.length; i++) source.data[i] = i + value
      writeFileSync(join(dir, name + '.png'), PNG.sync.write(source))
    }
    expect(packLitPieces(root, 8)).toEqual([
      { w: 8, h: 6 },
      { w: 8, h: 6 },
    ])
    const [entry] = JSON.parse(readFileSync(pack, 'utf8')).atelier.files
    expect(entry).toEqual({ type: 'multiatlas', key: 'pecas_luz', url: 'phaser/pecas_luz.json' })
    const { textures } = JSON.parse(readFileSync(join(root, entry.url), 'utf8'))
    for (const [i, name] of ['a', 'b'].entries()) {
      const page = textures[i]
      expect(page.frames).toEqual([{ filename: name, frame: { x: 2, y: 2, w: 3, h: 2 }, pivot: make(0).pivot }])
      for (const [url, value] of [
        [page.image, 4],
        [page.normalMap, 9],
      ] as const) {
        const data = PNG.sync.read(readFileSync(join(root, url))).data
        for (let y = 0; y < 2; y++) {
          const start = ((2 + y) * 8 + 2) * 4
          expect([...data.subarray(start, start + 12)]).toEqual(
            Array.from({ length: 12 }, (_, n) => value + 12 * i + 24 * y + n),
          )
        }
      }
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

it('takes the empty rims off the ground shadows only, and leaves each where it was drawn', () => {
  const root = mkdtempSync(join(tmpdir(), 'lit-shadows-'))
  try {
    mkdirSync(join(root, 'phaser'))
    const file = {
      type: 'atlas',
      key: 'pecas_luz',
      atlasURL: 'phaser/pecas.json',
      textureURL: 'phaser/c.png',
      normalMap: 'phaser/n.png',
    }
    writeFileSync(join(root, 'phaser/pack.json'), JSON.stringify({ atelier: { files: [file] } }))
    const item = (x: number) => ({
      frame: { x, y: 0, w: 6, h: 5 },
      trimmed: false,
      spriteSourceSize: { x: 0, y: 0, w: 6, h: 5 },
      sourceSize: { w: 6, h: 5 },
      pivot: { x: 0.5, y: 0.8 },
    })
    const frames = { arvore: item(0), arvore_sombra: item(6) }
    writeFileSync(join(root, 'phaser/pecas.json'), JSON.stringify({ frames }))
    // The same 2x1 px in the tree and in its shadow: two across from the left, three down.
    const source = new PNG({ width: 12, height: 5, fill: true })
    for (const x of [2, 3, 8, 9]) source.data.fill(200, (3 * 12 + x) * 4, (3 * 12 + x + 1) * 4)
    for (const name of ['c', 'n']) writeFileSync(join(root, `phaser/${name}.png`), PNG.sync.write(source))
    packLitPieces(root, 32)
    const { textures } = JSON.parse(readFileSync(join(root, 'phaser/pecas_luz.json'), 'utf8'))
    const packed = Object.fromEntries(textures[0].frames.map((frame: { filename: string }) => [frame.filename, frame]))
    expect(packed.arvore).toEqual({ ...frames.arvore, filename: 'arvore', frame: { x: 2, y: 2, w: 6, h: 5 } })
    const { frame, spriteSourceSize, trimmed, sourceSize, pivot } = packed.arvore_sombra
    expect({ spriteSourceSize, trimmed, sourceSize, pivot }).toEqual({
      spriteSourceSize: { x: 2, y: 3, w: 2, h: 1 },
      trimmed: true,
      sourceSize: frames.arvore.sourceSize,
      pivot: frames.arvore.pivot,
    })
    expect(frame).toMatchObject({ w: 2, h: 1 })
    const image = PNG.sync.read(readFileSync(join(root, 'phaser/c.png')))
    expect(image.data[(frame.y * image.width + frame.x) * 4 + 3]).toBe(200)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
