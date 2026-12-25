import { vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { describe, expect, it } from 'vitest'
import { ROCK_MARKS } from '../constants/wilds'
import { RockMarks, rubbleStrength } from './RockMarks'

interface FakeImage {
  textureKey: string
  frame?: string
  alpha: number
  destroyed: boolean
  setDepth(): FakeImage
  setAlpha(alpha: number): FakeImage
  destroy(): void
}

function fakeScene() {
  const images: FakeImage[] = []
  const scene = {
    add: {
      image(_x: number, _y: number, textureKey: string, frame?: string): FakeImage {
        const image: FakeImage = {
          textureKey,
          frame,
          alpha: 1,
          destroyed: false,
          setDepth() {
            return this
          },
          setAlpha(alpha: number) {
            this.alpha = alpha
            return this
          },
          destroy() {
            this.destroyed = true
          },
        }
        images.push(image)
        return image
      },
    },
  }
  return { scene: scene as unknown as Phaser.Scene, images }
}

describe('RockMarks', () => {
  it('shows one gravel per broken rock, fades it, and takes away those whose time is over', () => {
    const { scene, images } = fakeScene()
    const marks = new RockMarks(scene)

    marks.showRubble(1, vec2(4.5, 4))
    marks.showRubble(2, vec2(8.5, 4))
    marks.showRubble(1, vec2(4.5, 4), 0.5)
    expect(images.map((image) => [image.frame, image.alpha])).toEqual([
      [ROCK_MARKS.rubbleFrame, 0.5],
      [ROCK_MARKS.rubbleFrame, 1],
    ])

    marks.keepRubble(new Set([2]))
    expect(images.map((image) => image.destroyed)).toEqual([true, false])
  })

  it('keeps the gravel whole at first, then only ever fades it, to nothing at the end of its day', () => {
    expect(rubbleStrength(0)).toBe(1)
    expect(rubbleStrength(ROCK_MARKS.rubbleWholeFor)).toBe(1)
    const fading = [0.4, 0.6, 0.8, 0.99].map(rubbleStrength)
    expect(fading).toEqual([...fading].sort((a, b) => b - a))
    expect(fading.at(-1)).toBeGreaterThan(0)
    expect(rubbleStrength(1)).toBe(0)
    expect(rubbleStrength(3)).toBe(0)
  })
})
