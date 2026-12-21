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
