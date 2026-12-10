import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { type AudioManifest, buildManifest, busOf, loops } from './audio-manifest'

const ASSETS = join(resolve(dirname(fileURLToPath(import.meta.url)), '..'), 'apps/client/public/assets')

describe('audio manifest rules', () => {
  it('loops songs except jingles, and sfx named _loop or amb_', () => {
    expect(loops('fazenda_dia', 'music')).toBe(true)
    expect(loops('jingle_nivel', 'music')).toBe(false)
    expect(loops('chuva_forte_loop', 'sfx')).toBe(true)
    expect(loops('amb_rio', 'sfx')).toBe(true)
    expect(loops('trovao_perto', 'sfx')).toBe(false)
    expect(loops('canto_coruja_1', 'sfx')).toBe(false)
  })

  it('puts each sound on its mixer bus', () => {
    expect(busOf('vila', 'music')).toBe('music')
    expect(busOf('jingle_missao', 'music')).toBe('jingle')
    expect(busOf('amb_noite', 'sfx')).toBe('ambience')
    expect(busOf('trovao_longe', 'sfx')).toBe('ambience')
    expect(busOf('canto_passaro_1', 'sfx')).toBe('ambience')
    expect(busOf('ui_toque', 'sfx')).toBe('ui')
    expect(busOf('fala_tio', 'sfx')).toBe('ui')
    expect(busOf('venda', 'sfx')).toBe('ui')
    expect(busOf('machado_1', 'sfx')).toBe('sfx')
  })

  it('groups numbered variants and lists ogg before m4a', () => {
    const m = buildManifest([
      { id: 'passo_terra_2', kind: 'sfx' },
      { id: 'passo_terra_1', kind: 'sfx' },
      { id: 'regar', kind: 'sfx' },
    ])
    expect(m.variants).toEqual({ passo_terra: ['passo_terra_1', 'passo_terra_2'] })
    expect(m.sounds.regar!.urls).toEqual(['audio/sfx/regar.ogg', 'audio/sfx/regar.m4a'])
  })
})

describe('exported audio (pnpm audio:export)', () => {
  const manifest = JSON.parse(readFileSync(join(ASSETS, 'audio/manifest.json'), 'utf8')) as AudioManifest

  it('has every file the manifest names', () => {
    const missing = Object.values(manifest.sounds)
      .flatMap((s) => s.urls)
      .filter((url) => !existsSync(join(ASSETS, url)))
    expect(missing).toEqual([])
  })

  it('covers the core of the sound map', () => {
    for (const id of [
      'ui_toque',
      'regar',
      'colher_1',
      'machado_1',
      'cachorro_late_1',
      'pesca_fisgou',
      'chuva_forte_loop',
      'amb_rio',
      'fazenda_dia',
      'vila',
    ]) {
      expect(manifest.sounds[id], id).toBeDefined()
    }
  })
})
