import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { collectAssetVersions } from './assetVersions'

describe('collectAssetVersions', () => {
  let root = ''
  afterEach(() => rmSync(root, { recursive: true, force: true }))

  function exportArt(picture: string, atlas: string): Record<string, string> {
    root = mkdtempSync(join(tmpdir(), 'ff2-versions-'))
    mkdirSync(join(root, 'public/assets/atelier/phaser'), { recursive: true })
    writeFileSync(join(root, 'public/assets/atelier/phaser/pecas.png'), picture)
    writeFileSync(join(root, 'public/assets/atelier/phaser/pecas.json'), atlas)
    mkdirSync(join(root, 'maps'))
    writeFileSync(join(root, 'maps/farm.tmj'), '{}')
    return collectAssetVersions([
      { dir: join(root, 'public'), urlPrefix: '' },
      { dir: join(root, 'maps'), urlPrefix: 'maps/' },
    ])
  }

  it('versions each file by the url the game loads it from', () => {
    expect(Object.keys(exportArt('png', 'json')).sort()).toEqual([
      'assets/atelier/phaser/pecas.json',
      'assets/atelier/phaser/pecas.png',
      'maps/farm.tmj',
    ])
  })

  it('gives a file a new version exactly when its contents change', () => {
    const before = exportArt('png v1', 'json')
    rmSync(root, { recursive: true })
    const after = exportArt('png v2', 'json')
    expect(after['assets/atelier/phaser/pecas.png']).not.toBe(before['assets/atelier/phaser/pecas.png'])
    expect(after['assets/atelier/phaser/pecas.json']).toBe(before['assets/atelier/phaser/pecas.json'])
  })
})
