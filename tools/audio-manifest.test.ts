import { existsSync, readdirSync, readFileSync } from 'node:fs'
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
    expect(busOf('canto_passaro_1', 'sfx')).toBe('ambience')
    expect(busOf('ui_toque', 'sfx')).toBe('ui')
    expect(busOf('fala_tio', 'sfx')).toBe('ui')
    expect(busOf('venda', 'sfx')).toBe('ui')
    expect(busOf('machado_1', 'sfx')).toBe('sfx')
  })

  it('keeps weather loops under ambience and single impacts under effects', () => {
    for (const id of [
      'chuva_fraca_loop',
      'chuva_forte_loop',
      'chuva_telhado_loop',
      'vento_fraco_loop',
      'vento_forte_loop',
      'sapos_loop',
    ]) {
      expect(busOf(id, 'sfx'), id).toBe('ambience')
    }
    for (const id of [
      'trovao_perto',
      'trovao_longe',
      'arvore_estala',
      'tronco_baque',
      'poca_pisar_1',
      'poca_pisar_2',
    ]) {
      expect(busOf(id, 'sfx'), id).toBe('sfx')
    }
  })

  it('groups numbered variants, lists ogg before m4a for sfx, and m4a only for music', () => {
    const m = buildManifest([
      { id: 'passo_terra_2', kind: 'sfx' },
      { id: 'passo_terra_1', kind: 'sfx' },
      { id: 'regar', kind: 'sfx' },
      { id: 'tema', kind: 'music' },
    ])
    expect(m.variants).toEqual({ passo_terra: ['passo_terra_1', 'passo_terra_2'] })
    expect(m.sounds.regar!.urls).toEqual(['audio/sfx/regar.ogg', 'audio/sfx/regar.m4a'])
    expect(m.sounds.tema!.urls).toEqual(['audio/music/tema.m4a'])
  })
})

describe('exported audio (pnpm audio:export)', () => {
  const manifest = JSON.parse(readFileSync(join(ASSETS, 'audio/manifest.json'), 'utf8')) as AudioManifest

  it('loops only the greenhouse bed among the repair sounds', () => {
    expect(manifest.sounds.bica_agua).toMatchObject({ bus: 'sfx', loop: false })
    expect(manifest.sounds.selo).toMatchObject({ bus: 'ui', loop: false })
    expect(manifest.sounds.estufa).toMatchObject({ bus: 'ambience', loop: true })
  })

  it('ships the mixer bus selected for each sound', () => {
    for (const [id, entry] of Object.entries(manifest.sounds)) {
      expect(entry.bus, id).toBe(busOf(id, entry.kind))
    }
  })

  it('has every file the manifest names', () => {
    const missing = Object.values(manifest.sounds)
      .flatMap((s) => s.urls)
      .filter((url) => !existsSync(join(ASSETS, url)))
    expect(missing).toEqual([])
  })

  it('publishes music as .m4a only and keeps both formats for sfx', () => {
    const musicFiles = readdirSync(join(ASSETS, 'audio/music'))
    expect(musicFiles.length).toBeGreaterThan(0)
    expect(musicFiles.every((f) => f.endsWith('.m4a'))).toBe(true)

    for (const [id, entry] of Object.entries(manifest.sounds)) {
      if (entry.kind === 'music') {
        expect(entry.urls, id).toEqual([`audio/music/${id}.m4a`])
      } else {
        expect(entry.urls, id).toEqual([`audio/sfx/${id}.ogg`, `audio/sfx/${id}.m4a`])
      }
    }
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
