import type Phaser from 'phaser'
import { afterEach, expect, it, vi } from 'vitest'
import type { CausoId } from '@ff2/shared'
import icons from '../../../public/assets/atelier/icones/icones.json'
import { CAUSO_ALBUM, CAUSO_PAGES } from '../../constants/causoAlbum'
import { CausoAlbum } from './CausoAlbum'

vi.mock('phaser', () => ({ default: { TintModes: { FILL: 0 } } }))
afterEach(() => vi.unstubAllGlobals())

/** Capture the actual printed words, pictures and interactive areas, without a WebGL renderer. */
function setup(still = true) {
  vi.stubGlobal('window', { matchMedia: () => ({ matches: still }) })
  const words: string[] = []
  const pictures: string[] = []
  const release: ((pointer: { getDistance: () => number }) => void)[] = []
  const zones: Phaser.GameObjects.Zone[] = []
  const onRead = vi.fn()
  const tween = vi.fn()
  const chain = vi.fn().mockReturnThis()
  const shape = () => ({
    scene,
    add: chain,
    setScrollFactor: chain,
    setDepth: chain,
    setDisplaySize: chain,
    setScale: chain,
    setAlpha: chain,
    setTint: chain,
    setTintMode: chain,
    setFlipY: chain,
    setAngle: chain,
    setOrigin: chain,
    setX: chain,
    setPosition: chain,
    setInteractive: chain,
    fillStyle: chain,
    fillRect: chain,
    removeAll: chain,
    once: chain,
    width: 32,
    scaleX: 1,
    getTextBounds: () => ({ characters: [] }),
  })
  const scene: Phaser.Scene = {
    cache: { json: { get: () => icons } },
    tweens: { add: tween },
    add: {
      container: shape,
      rectangle: shape,
      graphics: shape,
      image(_x: number, _y: number, _key: string, index?: number) {
        if (index !== undefined) pictures.push(icons.icons[index]!.id)
        return shape()
      },
      bitmapText(_x: number, _y: number, _font: string, text: string) {
        words.push(text)
        return shape()
      },
      zone() {
        const zone = {
          ...shape(),
          destroy: vi.fn(),
          on(event: string, fn: (typeof release)[number]) {
            if (event === 'pointerup') release.push(fn)
          },
        } as unknown as Phaser.GameObjects.Zone
        zones.push(zone)
        return zone
      },
    },
  } as unknown as Phaser.Scene
  return { album: new CausoAlbum(scene, 292, onRead), words, pictures, zones, release, onRead, tween }
}

it('shows just one row from the first discovery, without a teaser or hidden hit target', () => {
  const { album, words, zones, release, onRead } = setup()
  album.show([])
  expect(zones).toHaveLength(0)
  expect(words).toEqual([])
  expect(album.show(['lobo'], 'saci')).toBe(CAUSO_ALBUM.title)
  expect(album.reading).toBe(false)
  expect(words).toEqual(['O último baile', 'Coreto da vila'])
  expect(zones).toHaveLength(1)
  release[0]!({ getDistance: () => 40 })
  expect(onRead).not.toHaveBeenCalled()
  release[0]!({ getDistance: () => 1 })
  expect(onRead).toHaveBeenCalledWith('lobo')
  expect(album.show(['lobo'], 'lobo')).toBe('O último baile')
  expect(zones[0]!.destroy).toHaveBeenCalledOnce()
  expect(album.owns(zones[0]!)).toBe(true)
  expect(album.reading).toBe(true)
  expect(album.show(['lobo'])).toBe(CAUSO_ALBUM.title)
  expect(album.reading).toBe(false)
})

it('keeps discovery order and reads every scene using the shipped icon sheet, with no motion when reduced', () => {
  const { album, pictures, words, release, onRead, tween } = setup()
  const ids: CausoId[] = ['saci', 'cida', 'lobo', 'pandora', 'bilu', 'cao', 'sino', 'raio-de-sorte']
  album.show(ids)
  expect(words.slice(0, 4)).toEqual(['O gorro do Saci', 'Na fazenda', 'O eco de Cida', 'A Lavra'])
  expect(release).toHaveLength(ids.length)
  release.forEach((fn) => fn({ getDistance: () => 0 }))
  expect(onRead.mock.calls.map(([id]) => id)).toEqual(ids)
  for (const id of ids) {
    pictures.length = words.length = 0
    expect(album.show(ids, id)).toBe(CAUSO_PAGES[id].title)
    expect(words).toContain(CAUSO_PAGES[id].where)
    if (id === 'raio-de-sorte') expect(pictures).toEqual(expect.arrayContaining(['energia', 'tempestade-dia']))
    if (id === 'sino') expect(pictures).toContain('sino')
    if (id === 'cao') expect(pictures).toContain('pegada-lobo')
    if (id === 'lobo') expect(pictures).toContain('laco-xadrez')
    if (id === 'bilu') expect(words).toContain('Bilu')
  }
  expect(tween).not.toHaveBeenCalled()
  album.clear()
  expect(album.reading).toBe(false)
})

it('reveals the boot steps before the paw prints', () => {
  const { album, pictures, tween } = setup(false)
  album.show(['lobo'], 'lobo')
  expect(pictures.slice(0, 8)).toEqual([...Array(4).fill('pegada-botina'), ...Array(4).fill('pegada-lobo')])
  const delays = tween.mock.calls.slice(0, 8).map(([options]) => options.delay)
  expect(delays[4]).toBeGreaterThan(delays[3])
})

it('marks unread entries until the first reveal, respecting reduced motion', () => {
  const { album, pictures, tween } = setup()
  album.show(['lobo', 'saci'], undefined, ['lobo'])
  expect(pictures.filter((p) => p === CAUSO_ALBUM.star)).toHaveLength(1)
  album.show(['lobo'], 'lobo', ['lobo'])
  expect(tween).not.toHaveBeenCalled()
  pictures.length = 0
  album.show(['lobo', 'saci'])
  expect(pictures).not.toContain(CAUSO_ALBUM.star)
})
