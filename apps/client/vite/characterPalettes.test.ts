import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { PNG } from 'pngjs'
import { expect, it } from 'vitest'
import { characterPalettes } from './characterPalettes'

const ART = 'assets/atelier/'
const PACK = ART + 'phaser/pack.json'
/** Both shirts together need SIDE x SIDE colours, past the limit of one index image. Each by itself needs SIDE. */
const SIDE = 70

it('indexes each item by itself when items of one cut have too many colours together', () => {
  const source = mkdtempSync(join(tmpdir(), 'ff2-palettes-'))
  try {
    const paths = new Set<string>()
    const write = (path: string, data: string | Buffer) => {
      mkdirSync(dirname(join(source, path)), { recursive: true })
      writeFileSync(join(source, path), data)
      paths.add(path)
    }
    const files = [
      'homem/camisa',
      'homem_morena/camisa_azul',
      'homem/camisa-xadrez',
      'homem_morena/camisa-xadrez_azul',
    ].map((name, n) => {
      const png = new PNG({ width: SIDE, height: SIDE })
      const plaid = name.includes('xadrez')
      for (let p = 0; p < SIDE * SIDE; p++) {
        png.data.set([plaid ? Math.floor(p / SIDE) : p % SIDE, n, 0, 255], p * 4)
      }
      const textureURL = `personagens/${name}.png`
      const atlasURL = `personagens/${name}.json`
      write(ART + textureURL, PNG.sync.write(png))
      write(ART + atlasURL, JSON.stringify({ frames: {}, meta: { image: textureURL, size: { w: SIDE, h: SIDE } } }))
      return { type: 'aseprite', key: 'personagem_' + name.replace('/', '__'), textureURL, atlasURL }
    })
    write(PACK, JSON.stringify({ atelier: { files } }))

    const changes = characterPalettes(source, paths)

    const packed = JSON.parse(changes.get(PACK)!.toString()).atelier.files as { textureURL: string; palette: number }[]
    expect(packed.map(({ textureURL, palette }) => [textureURL, palette])).toEqual([
      ['personagens/homem/camisa.indexed.webp', 0],
      ['personagens/homem/camisa.indexed.webp', 1],
      ['personagens/homem/camisa-xadrez.indexed.webp', 0],
      ['personagens/homem/camisa-xadrez.indexed.webp', 1],
    ])
    for (const { textureURL } of files) expect(changes.get(ART + textureURL)).toBeNull()
  } finally {
    rmSync(source, { recursive: true, force: true })
  }
})
