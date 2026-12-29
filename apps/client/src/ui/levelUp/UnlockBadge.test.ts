import { levelUnlocks } from '@ff2/shared'
import { expect, it, vi } from 'vitest'
import type Phaser from 'phaser'
import { MYSTERY_COLOUR } from '../../constants/shop'
import { UnlockBadge, shopUnlock, unlockLook } from './UnlockBadge'

vi.mock('phaser', () => ({ default: { TintModes: { FILL: 1, MULTIPLY: 0 } } }))
vi.mock('../icons', () => ({ iconFrame: (_: unknown, id: string) => id }))
vi.mock('../kit/CutPaper', () => ({
  CutPaper: class {
    parts: unknown[] = []
    place() {
      return this
    }
    setAlpha() {
      return this
    }
  },
}))

it('keeps the newest decoration at its place under the medal', () => {
  const badge = levelUnlocks(45, 47).find((unlock) => unlock.kind === 'decoration')!
  expect(unlockLook(badge)).toEqual({ iconId: 'mesa-com-toalha-xadrez', name: 'Nova decoração no Tio', home: 'place' })
})

it('reveals only shop items and preserves the grouped decoration in a multi-level gain', () => {
  const unlocks = levelUnlocks(1, 30)
  expect(new Set(unlocks.filter(shopUnlock).map(({ kind }) => kind))).toEqual(
    new Set(['rod', 'seed', 'bait', 'decoration']),
  )
  expect(unlocks.some((u) => u.kind === 'spot')).toBe(false)
  expect(unlocks.filter((u) => u.kind === 'decoration')).toHaveLength(1)
  expect(unlocks.filter((u) => !shopUnlock(u)).map(({ kind }) => kind)).toEqual(
    expect.arrayContaining(['energy', 'plot', 'theft']),
  )
})

it('announces theft at level 8 using the mask', () => {
  expect(levelUnlocks(7, 8).map(unlockLook)).toContainEqual({
    iconId: 'mao-pegar',
    name: 'Roubo nas visitas liberado',
    home: 'place',
  })
  expect(levelUnlocks(1, 7).some((u) => u.kind === 'theft')).toBe(false)
})

function badgeScene() {
  const sprite = () => ({
    visible: true,
    displayWidth: 64,
    displayHeight: 64,
    width: 130,
    height: 12,
    alpha: 1,
    setScale: vi.fn().mockReturnThis(),
    setPosition: vi.fn().mockReturnThis(),
    setAngle: vi.fn().mockReturnThis(),
    setTintMode: vi.fn().mockReturnThis(),
    setTint: vi.fn().mockReturnThis(),
    clearTint: vi.fn().mockReturnThis(),
    setText: vi.fn().mockReturnThis(),
    setFrame: vi.fn().mockReturnThis(),
    setDepth: vi.fn().mockReturnThis(),
    setScrollFactor: vi.fn().mockReturnThis(),
    add: vi.fn(),
    addAt: vi.fn(),
    setVisible(show: boolean) {
      this.visible = show
      return this
    },
    setAlpha(value: number) {
      this.alpha = value
      return this
    },
  })
  const images: ReturnType<typeof sprite>[] = []
  const name = sprite()
  const tweens = new Map<unknown, () => void>()
  const scene = {
    add: {
      container: sprite,
      bitmapText: () => name,
      image: () => {
        const image = sprite()
        images.push(image)
        return image
      },
    },
    tweens: {
      add: ({ targets, onComplete }: { targets: unknown; onComplete?: () => void }) => {
        if (onComplete) tweens.set(targets, onComplete)
      },
      killTweensOf: (targets: unknown[]) => targets.forEach((target) => tweens.delete(target)),
    },
  }
  const badge = new UnlockBadge(scene as unknown as Phaser.Scene)
  return { badge, name, images, icon: images[0]!, tweens }
}

const bronze = { kind: 'rod', rodId: 'bronze' } as const
it('keeps the final width while locked, chimes at release and clears the spark pool when hurried', () => {
  const { badge, name, icon, images, tweens } = badgeScene()
  const sound = vi.fn()
  badge.show(bronze)
  const width = badge.width
  expect(name.alpha).toBe(0)
  expect(icon.setTint).toHaveBeenCalledWith(MYSTERY_COLOUR)
  badge.release(100, sound)
  expect(sound).not.toHaveBeenCalled()
  const lock = images.at(-1)!
  tweens.get(lock)!()
  expect(sound).toHaveBeenCalledOnce()
  expect(lock.visible).toBe(false)
  expect(icon.clearTint).toHaveBeenCalledOnce()
  expect(images.slice(1).some((img) => img.visible)).toBe(true)
  badge.finishReveal()
  expect(tweens.size).toBe(0)
  expect(images.slice(1).some((img) => img.visible)).toBe(false)
  expect(name.alpha).toBe(1)
  expect(badge.width).toBe(width)
})

it('cancels a pending release on tap and reuses the badge in reduced motion with no lock or delayed sound', () => {
  const { badge, name, images, tweens } = badgeScene()
  const sound = vi.fn()
  badge.show(bronze)
  badge.release(200, sound)
  expect(tweens.size).toBe(1)
  badge.finishReveal()
  expect(tweens.size).toBe(0)
  expect(name.alpha).toBe(1)
  badge.hide()
  badge.show(bronze, true)
  badge.release(200, sound)
  expect(tweens.size).toBe(0)
  expect(sound).not.toHaveBeenCalled()
  expect(images.slice(1).some((img) => img.visible)).toBe(false)
  expect(name.alpha).toBe(1)
})
