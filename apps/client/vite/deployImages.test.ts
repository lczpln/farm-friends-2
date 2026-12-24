import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PNG } from 'pngjs'
import { expect, it } from 'vitest'
import { versionedUrl } from '../src/scenes/versionedUrl'
import { collectAssetVersions, contentVersion } from './assetVersions'
import { entryNotice } from './entryNotice'
import { fileURLToPath } from 'node:url'
import { deployImages, isGameTexture } from './deployImages'

it('converts all Atelier textures while preserving install icons and map sources', () => {
  expect(isGameTexture('pwa/hen-192.png')).toBe(false)
  expect(isGameTexture('assets/atelier/cenas/pwa-amanhecer.png')).toBe(true)
  expect(isGameTexture('assets/atelier/fontes/botao.png')).toBe(true)
  expect(isGameTexture('assets/atelier/icones/icones.png')).toBe(true)
  expect(isGameTexture('maps/tilesets/atelier/chao.png')).toBe(false)
  expect(isGameTexture('assets/atelier/phaser/pecas_n.png')).toBe(true)
})

const hasCodec = ['cwebp', 'dwebp'].every((tool) => spawnSync(tool, ['-version']).status === 0)
it.skipIf(!hasCodec)('shares exact layouts and pixel tuples without touching the exported sheets', async () => {
  const root = mkdtempSync(join(tmpdir(), 'ff2-paperdoll-'))
  try {
    const source = join(root, 'source')
    const atelier = 'assets/atelier/'
    const pack = atelier + 'phaser/pack.json'
    const characters = 'personagens/homem/'
    for (const dir of ['phaser', characters]) mkdirSync(join(source, atelier, dir), { recursive: true })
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
      writeFileSync(join(source, atelier, file.textureURL), PNG.sync.write(png))
      writeFileSync(join(source, atelier, file.atlasURL), JSON.stringify({ frames: {}, meta }))
      return png.data
    })
    writeFileSync(join(source, pack), JSON.stringify({ atelier: { files } }))
    const before = collectAssetVersions([{ dir: source, urlPrefix: '' }])
    const cache = join(root, 'cache')
    const stage = await deployImages(source, cache)
    const versions = collectAssetVersions([{ dir: stage, urlPrefix: '' }])
    const deployed = JSON.parse(readFileSync(join(stage, pack), 'utf8')).atelier.files
    const { textureURL, atlasURL } = deployed[0]
    expect(textureURL).toMatch(/\.indexed\.webp$/)
    const atlas = JSON.parse(readFileSync(join(stage, atelier, atlasURL), 'utf8'))
    const decoded = execFileSync('dwebp', [join(stage, atelier, textureURL), '-quiet', '-pam', '-o', '-'])
    const indices = decoded.subarray(-originals[0]!.length)
    for (let n = 0; n < 3; n++) {
      expect(deployed[n]).toMatchObject({ key: files[n]!.key, textureURL, atlasURL })
      const palette = Buffer.from(atlas.palettes[deployed[n].palette], 'base64')
      const rgba = Buffer.alloc(indices.length)
      for (let p = 0; p < indices.length; p += 4) {
        expect(indices[p + 3]).toBe(255)
        const offset = indices.readUIntLE(p, 3) * 4
        palette.copy(rgba, p, offset, offset + 4)
      }
      expect(rgba.equals(originals[n]!)).toBe(true)
    }
    expect(deployed[3].atlasURL).not.toBe(atlasURL)
    expect(deployed[3].palette).toBeUndefined()
    expect(versions[atelier + 'personagens/homem/camisa_outra.webp']).toBeTruthy()
    expect(Object.keys(versions)).toHaveLength(5)
    expect(collectAssetVersions([{ dir: source, urlPrefix: '' }])).toEqual(before)
    const warm = await deployImages(source, cache)
    expect(collectAssetVersions([{ dir: warm, urlPrefix: '' }])).toEqual(versions)

    // A pure colour edit changes the shared palette but keeps the same cached index image.
    const edit = new PNG({ width: 20, height: 20 })
    for (let p = 0; p < edit.data.length; p += 4) edit.data.set([44, 55, 66, 255], p)
    writeFileSync(join(source, atelier, files[0]!.textureURL), PNG.sync.write(edit))
    const recoloured = await deployImages(source, cache)
    const changed = collectAssetVersions([{ dir: recoloured, urlPrefix: '' }])
    expect(Object.keys(changed).filter((path) => changed[path] !== versions[path])).toEqual([atelier + atlasURL])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

it.skipIf(!hasCodec)('preserves transparent RGB and verifies cached encodings before reuse', async () => {
  const root = mkdtempSync(join(tmpdir(), 'ff2-codec-'))
  try {
    const source = join(root, 'source')
    const cache = join(root, 'cache')
    const name = 'assets/atelier/personagens/ana'
    mkdirSync(join(source, 'assets/atelier/personagens'), { recursive: true })
    const png = new PNG({ width: 64, height: 64 })
    // A normal map may have meaningful RGB even under a fully transparent pixel.
    for (let i = 0; i < png.data.length; i += 4) png.data.set([100, 150, 200, i % 8 === 0 ? 255 : 0], i)
    const original = PNG.sync.write(png)
    writeFileSync(join(source, name + '.png'), original)
    const stage = await deployImages(source, cache)
    const encoded = readFileSync(join(stage, name + '.webp'))
    expect(encoded.length).toBeLessThan(original.length)
    expect(readFileSync(join(source, name + '.png')).equals(original)).toBe(true)
    const decoded = execFileSync('dwebp', [join(stage, name + '.webp'), '-quiet', '-pam', '-o', '-'])
    expect(decoded.subarray(-png.data.length).equals(png.data)).toBe(true)
    const versions = collectAssetVersions([{ dir: stage, urlPrefix: '' }])
    const hash = contentVersion(encoded)
    expect(versions).toEqual({ [name + '.webp']: hash })
    expect(versionedUrl('./' + name + '.png', versions)).toBe('./' + name + '.webp?v=' + hash)
    const warm = await deployImages(source, cache)
    expect(collectAssetVersions([{ dir: warm, urlPrefix: '' }])).toEqual(versions)
    const record = join(
      cache,
      readdirSync(cache).find((entry) => entry.endsWith('.bin'))!,
    )
    const intact = readFileSync(record)
    for (const bad of [Buffer.alloc(0), intact.subarray(0, -1), Buffer.alloc(intact.length)]) {
      writeFileSync(record, bad)
      const recovered = await deployImages(source, cache)
      expect(readFileSync(join(recovered, name + '.webp'))).toEqual(encoded)
      expect(readFileSync(record)).toEqual(intact)
    }
    writeFileSync(join(source, name + '.webp'), encoded)
    await expect(deployImages(source, cache)).rejects.toThrow('Conflicting WebP source')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

it.skipIf(!hasCodec)('ships WebP even when the PNG is smaller', async () => {
  const root = mkdtempSync(join(tmpdir(), 'ff2-format-'))
  try {
    const source = join(root, 'source')
    const name = 'assets/atelier/phaser/normal'
    mkdirSync(join(source, 'assets/atelier/phaser'), { recursive: true })
    // Small, noisy RGBA texture with little to compress.
    const png = new PNG({ width: 12, height: 12 })
    let seed = 2
    for (let i = 0; i < png.data.length; i++) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
      png.data[i] = seed >>> 24
    }
    const original = PNG.sync.write(png)
    writeFileSync(join(source, name + '.png'), original)
    const stage = await deployImages(source, join(root, 'cache'))
    const encoded = readFileSync(join(stage, name + '.webp'))
    expect(encoded.length).toBeGreaterThan(original.length)
    expect(readdirSync(join(stage, 'assets/atelier/phaser'))).toEqual(['normal.webp'])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

it.skipIf(!hasCodec)('embeds lossless offline controls and resolves the versioned WebP sunrise', () => {
  const sunrise = 'assets/atelier/cenas/pwa-amanhecer.webp'
  const wideSunrise = 'assets/atelier/cenas/pwa-amanhecer-largo.webp'
  const { worker, download } = entryNotice(
    fileURLToPath(new URL('../public/', import.meta.url)),
    { [sunrise]: 'abc', [wideSunrise]: 'def' },
    true,
  )
  expect(worker).toContain(sunrise + '?v=abc')
  expect(worker).toContain(wideSunrise + '?v=def')
  for (const output of [worker, download]) {
    expect(output).toContain('data:image/webp;base64,')
    expect(output).not.toContain('data:image/png')
  }
})
