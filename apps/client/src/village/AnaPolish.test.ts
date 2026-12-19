import { readFileSync } from 'node:fs'
import type { NpcView } from '@ff2/shared'
import type Phaser from 'phaser'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ANA_SHOP } from '../constants/anaShop'
import { CharacterSheets } from '../entities/characterSheets'
import type { AsepriteSheet } from '../entities/asepriteSheet'
import { AnaPolish, canPolish } from './AnaPolish'

const post = { x: 23.2, y: 31.4 }
const view: NpcView = {
  name: 'Ana',
  look: '',
  outside: true,
  moving: false,
  facing: 'down',
  x: Math.fround(post.x),
  y: Math.fround(post.y),
}
const sheet: AsepriteSheet = JSON.parse(
  readFileSync(new URL('../../public/assets/atelier/personagens/ana-polir.json', import.meta.url), 'utf8'),
)
const { idleMs, polishCycle } = ANA_SHOP.medals

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

async function setup() {
  const motion = { matches: false }
  vi.stubGlobal('window', { matchMedia: () => motion })
  const sheets = new CharacterSheets(new Map(), '')
  vi.spyOn(CharacterSheets, 'of').mockReturnValue(sheets)
  vi.spyOn(sheets, 'acquire').mockResolvedValue(vi.fn())
  const anims = {
    currentAnim: { key: 'idle-down' },
    isPlaying: true,
    create: vi.fn(),
    remove: vi.fn(),
    exists: () => true,
  }
  const sprite = {
    active: true,
    visible: true,
    scene: { cache: { json: { get: () => sheet } } },
    anims,
    once: vi.fn(),
    originX: 0.5,
    originY: 0.8,
    width: 39,
    height: 49,
    play(tag: string | { key: string }) {
      anims.currentAnim.key = typeof tag === 'string' ? tag : tag.key
    },
    setOrigin: vi.fn(),
  }
  const polish = new AnaPolish(sprite as unknown as Phaser.GameObjects.Sprite, post, 0)
  await vi.waitFor(() => expect(anims.create).toHaveBeenCalled())
  return { motion, sprite, anims, polish }
}

describe("Ana's medals", () => {
  it('matches the float32 post only while idle, facing the camera, with a corresponding exported gesture', () => {
    expect(canPolish(view, post)).toBe(true)
    for (const facing of Object.keys(ANA_SHOP.medals.chestX)) {
      expect(sheet.meta.frameTags.some((tag) => tag.name === polishCycle + '-' + facing)).toBe(true)
    }
    for (const change of [{ x: post.x + 1 }, { moving: true }, { outside: false }, { facing: 'up' }])
      expect(canPolish({ ...view, ...change }, post)).toBe(false)
  })
  it('glints once on finishing, then restores the ordinary idle sprite', async () => {
    const { polish, anims, sprite } = await setup()
    expect(polish.update(view, false, idleMs)).toBe(false)
    expect(anims.currentAnim.key).toBe('polir-down')
    anims.isPlaying = false
    expect(polish.update(view, false, idleMs + 1)).toBe(true)
    expect(anims.currentAnim.key).toBe('idle-down')
    expect(sprite.setOrigin).toHaveBeenLastCalledWith(sprite.originX, sprite.originY)
    expect(polish.update(view, false, idleMs + 2)).toBe(false)
  })
  it('keeps a walk that interrupted the gesture and skips motion for reduced motion or conversation', async () => {
    const { polish, anims, sprite, motion } = await setup()
    motion.matches = true
    expect(polish.update(view, false, idleMs)).toBe(false)
    motion.matches = false
    expect(polish.update(view, true, 2 * idleMs)).toBe(false)
    expect(sprite.setOrigin).not.toHaveBeenCalled()
    polish.update(view, false, 3 * idleMs)
    anims.currentAnim.key = 'walk-left'
    expect(polish.update({ ...view, moving: true }, false, 3 * idleMs + 1)).toBe(false)
    expect(anims.currentAnim.key).toBe('walk-left')
    expect(sprite.setOrigin).toHaveBeenLastCalledWith(sprite.originX, sprite.originY)
  })
})
