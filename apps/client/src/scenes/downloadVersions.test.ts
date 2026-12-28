import { expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { downloadVersions } from './downloadVersions'
import type { AssetPack } from '../entities/characterPack'
import type { SoundManifest } from '../audio/soundManifest'
import { AREA_MUSIC } from '../constants/audio'
import { sceneSoundIds } from '../audio/sceneSounds'
import { soundsFor } from '../audio/soundManifest'

const painted = { type: 'atlas', key: 'pecas', textureURL: 'phaser/pecas.png', atlasURL: 'phaser/pecas.json' }
const lit = {
  type: 'atlas',
  key: 'pecas_luz',
  textureURL: 'phaser/pecas_cor.png',
  atlasURL: 'phaser/pecas.json',
  normalMap: 'phaser/pecas_n.png',
}
const pack: AssetPack = { atelier: { files: [painted, lit] } }
const track = (id: string) => ({
  bus: 'sfx',
  kind: 'sfx',
  loop: false,
  urls: ['audio/sfx/' + id + '.ogg', 'audio/sfx/' + id + '.m4a'],
})
const manifest: SoundManifest = {
  sounds: {
    ui_toque: track('ui_toque'),
    passo_grama_1: track('passo_grama_1'),
    passo_grama_2: track('passo_grama_2'),
    future: track('future'),
    tema: { ...track('tema'), urls: ['audio/music/tema.m4a'] },
  },
  variants: { passo_grama: ['passo_grama_1', 'passo_grama_2'] },
}
const versions = Object.fromEntries(
  [
    'maps/farm.tmj',
    'maps/tilesets/atelier/pecas.tsj',
    'maps/tilesets/atelier/chao.tsj',
    'maps/tilesets/atelier/chao.png',
    'maps/tilesets/atelier/pecas/animal.png',
    'maps/tilesets/atelier/chao.tsx',
    'assets/atelier/phaser/pecas.webp',
    'assets/atelier/phaser/pecas_cor.webp',
    'assets/atelier/phaser/pecas_n.webp',
    'assets/atelier/phaser/pecas.json',
    'assets/atelier/personagens/body.indexed.webp',
    'assets/atelier/cenas/pwa-amanhecer.webp',
    'assets/audio/manifest.json',
    ...Object.values(manifest.sounds).flatMap((sound) => sound.urls.map((url) => 'assets/' + url)),
  ].map((path, i) => [path, String(i)]),
)

it('excludes only editor files and the superseded painted atlas while preserving the full release', () => {
  const wanted = downloadVersions(versions, pack, manifest, (urls) => urls[0])
  expect(Object.keys(wanted).filter((path) => path.startsWith('maps/'))).toEqual([
    'maps/farm.tmj',
    'maps/tilesets/atelier/pecas.tsj',
    'maps/tilesets/atelier/chao.tsj',
  ])
  const image = 'assets/atelier/phaser/pecas.webp'
  expect(wanted[image]).toBeUndefined()
  for (const path of Object.keys(versions).filter((path) => path.startsWith('assets/atelier/') && path !== image))
    expect(wanted[path]).toBe(versions[path])
  expect(downloadVersions(versions, { atelier: { files: [painted] } }, manifest, (urls) => urls[0])[image]).toBe(
    versions[image],
  )
  const pngVersions = { 'assets/atelier/phaser/pecas.png': '1' }
  expect(downloadVersions(pngVersions, pack, manifest, () => undefined)).toEqual({})
  expect(downloadVersions(pngVersions, { atelier: { files: [painted] } }, manifest, () => undefined)).toEqual(
    pngVersions,
  )
})

it('downloads both lit pages and their normals without the painted atlas or its frame list', () => {
  const selected = { type: 'multiatlas', key: 'pecas_luz', url: 'phaser/pecas_luz.json' }
  const pages = ['pecas_luz.json', 'pecas_cor.webp', 'pecas_cor-1.webp', 'pecas_n.webp', 'pecas_n-1.webp']
  const files = (names: string[]) => Object.fromEntries(names.map((name) => ['assets/atelier/phaser/' + name, name]))
  expect(
    downloadVersions(
      files([...pages, 'pecas.json', 'pecas.webp']),
      { atelier: { files: [painted, selected] } },
      manifest,
      () => undefined,
    ),
  ).toEqual(files(pages))
})

it.each(['ogg', 'm4a'])(
  'selects one %s per effect variant and keeps music, the manifest and on-demand fallback',
  (format) => {
    const wanted = downloadVersions(
      versions,
      pack,
      manifest,
      (urls) => urls.find((url) => url.endsWith(format)) ?? urls[0],
    )
    expect(Object.keys(wanted).filter((path) => path.startsWith('assets/audio/'))).toEqual([
      'assets/audio/manifest.json',
      'assets/audio/sfx/ui_toque.' + format,
      'assets/audio/sfx/passo_grama_1.' + format,
      'assets/audio/sfx/passo_grama_2.' + format,
      'assets/audio/music/tema.m4a',
    ])
    expect(manifest.sounds.future!.urls).toHaveLength(2)
    expect(versions['assets/audio/sfx/future.ogg']).toBeTruthy()
  },
)

it('includes all biomes, village, mine, trail and decorations and only asks for exported sounds', () => {
  const audio = JSON.parse(
    readFileSync(new URL('../../public/assets/audio/manifest.json', import.meta.url), 'utf8'),
  ) as SoundManifest
  const ids = sceneSoundIds()
  // The map asks for only its current tune. These must not add nine songs to installation.
  expect(ids.filter((id) => AREA_MUSIC.has(id))).toEqual([])
  expect(ids.filter((id) => !audio.sounds[id] && !audio.variants[id])).toEqual([])
  expect(soundsFor(audio, ids)).toEqual(
    expect.arrayContaining([
      'tema',
      'fazenda_dia',
      'amb_mata',
      'amb_rio',
      'amb_campo',
      'amb_serra',
      'amb_vila_noite',
      'carrinho_sai',
      'placa_desce',
      'radio_viola',
      'bau_abrir',
      'bau_fechar',
      'fala_feirante_1',
    ]),
  )
})
