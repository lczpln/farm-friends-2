import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { PNG } from 'pngjs'
import { expect, it } from 'vitest'
import { restoreColours } from '../apps/client/src/entities/characterPalette'
import { packCharacterPalettes } from './pack-character-palettes'

const PACK = 'phaser/pack.json'
/** Both shirts together need SIDE x SIDE colours, past the limit of one index image. Each by itself needs SIDE. */
const SIDE = 70

it('indexes each item by itself when items of one cut have too many colours together', () => {
  const source = mkdtempSync(join(tmpdir(), 'ff2-palettes-'))
  try {
    const write = (path: string, data: string | Buffer) => {
      mkdirSync(dirname(join(source, path)), { recursive: true })
      writeFileSync(join(source, path), data)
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
      write(textureURL, PNG.sync.write(png))
      write(atlasURL, JSON.stringify({ frames: {}, meta: { image: textureURL, size: { w: SIDE, h: SIDE } } }))
      return { type: 'aseprite', key: 'personagem_' + name.replace('/', '__'), textureURL, atlasURL }
    })
    write(PACK, JSON.stringify({ atelier: { files } }))

    packCharacterPalettes(source)

    const packed = JSON.parse(readFileSync(join(source, PACK), 'utf8')).atelier.files as {
      textureURL: string
      palette: number
    }[]
    expect(packed.map(({ textureURL, palette }) => [textureURL, palette])).toEqual([
      ['personagens/homem/camisa.indexed.png', 0],
      ['personagens/homem/camisa.indexed.png', 1],
      ['personagens/homem/camisa-xadrez.indexed.png', 0],
      ['personagens/homem/camisa-xadrez.indexed.png', 1],
    ])
    for (const { textureURL } of files) expect(existsSync(join(source, textureURL))).toBe(false)
  } finally {
    rmSync(source, { recursive: true, force: true })
  }
})

it('shares one index picture between sheets of one layout and keeps every pixel', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ff2-paperdoll-'))
  try {
    const characters = 'personagens/homem/'
    for (const folder of ['phaser', characters]) mkdirSync(join(dir, folder), { recursive: true })
    const read = (path: string) => readFileSync(join(dir, path))
    const files = ['camisa', 'camisa_azul', 'camisa_xadrez', 'camisa_outra'].map((name) => ({
      type: 'aseprite',
      key: 'personagem_homem__' + name,
      textureURL: characters + name + '.png',
      atlasURL: characters + name + '.json',
    }))
    const originals = files.map((file, n) => {
      const png = new PNG({ width: 20, height: 20 })
      // All pixels of the first variant look alike. The others distinguish >256 tuples,
      // including hidden RGB and partially transparent edges.
      for (let p = 0; p < png.width * png.height; p++) {
        png.data.set(n === 0 ? [1, 2, 3, 255] : [p & 255, p >> 8, n, p % 256], p * 4)
      }
      const meta = { image: file.textureURL, size: { w: 20, h: 20 }, pivot: { x: 10, y: n === 3 ? 10 : 12 } }
      writeFileSync(join(dir, file.textureURL), PNG.sync.write(png))
      writeFileSync(join(dir, file.atlasURL), JSON.stringify({ frames: {}, meta }))
      return png.data
    })
    writeFileSync(join(dir, PACK), JSON.stringify({ atelier: { files } }))

    expect(packCharacterPalettes(dir)).toEqual({ sheets: 3, pictures: 1 })

    const packed = JSON.parse(read(PACK).toString()).atelier.files
    const { textureURL, atlasURL } = packed[0]
    const { palettes } = JSON.parse(read(atlasURL).toString()) as { palettes: string[] }
    const picture = PNG.sync.read(read(textureURL)).data
    for (let n = 0; n < 3; n++) {
      expect(packed[n]).toMatchObject({ key: files[n]!.key, textureURL, atlasURL })
      const pixels = new Uint8Array(picture)
      restoreColours(pixels, palettes[packed[n].palette]!)
      expect(Buffer.from(pixels).equals(originals[n]!)).toBe(true)
    }
    // Another pivot is another layout: that sheet keeps its own picture.
    expect(packed[3]).toEqual(files[3])
    expect(PNG.sync.read(read(files[3]!.textureURL)).data.equals(originals[3]!)).toBe(true)

    // What is indexed already stays as it is.
    expect(packCharacterPalettes(dir)).toEqual({ sheets: 0, pictures: 0 })
    expect(JSON.parse(read(PACK).toString()).atelier.files).toEqual(packed)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
