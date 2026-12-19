import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PNG } from 'pngjs'
import { expect, it } from 'vitest'
import { versionedUrl } from '../src/scenes/versionedUrl'
import { collectAssetVersions, contentVersion } from './assetVersions'
import { deployImages, isGameTexture } from './deployImages'

it('keeps install icons, HTML, offline images and maps on their public URLs', () => {
  expect(isGameTexture('pwa/hen-192.png')).toBe(false)
  expect(isGameTexture('assets/atelier/cenas/pwa-amanhecer.png')).toBe(false)
  expect(isGameTexture('maps/tilesets/atelier/chao.png')).toBe(false)
  expect(isGameTexture('assets/atelier/phaser/pecas_n.png')).toBe(true)
})

const hasCodec = ['cwebp', 'dwebp'].every((tool) => spawnSync(tool, ['-version']).status === 0)
it.skipIf(!hasCodec)('versions only the smaller, pixel-exact deploy texture and reuses its encoding', async () => {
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
