import { vec2, WILD_FRAME, type WildSpot } from '@ff2/shared'
import type Phaser from 'phaser'
import { describe, expect, it } from 'vitest'
import { ROCK_MARKS } from '../constants/wilds'
import { RockMarks } from './RockMarks'

interface FakeImage {
  textureKey: string
  frame?: string
  visible: boolean
  depth: number
  setDepth(depth: number): FakeImage
  setVisible(visible: boolean): FakeImage
}

function fakeScene() {
  const images: FakeImage[] = []
  const scene = {
    add: {
      image(_x: number, _y: number, textureKey: string, frame?: string): FakeImage {
        const image: FakeImage = {
          textureKey,
          frame,
          visible: true,
          depth: 0,
          setDepth(depth: number) {
            this.depth = depth
            return this
          },
          setVisible(visible: boolean) {
            this.visible = visible
            return this
          },
        }
        images.push(image)
        return image
      },
    },
  }
  return { scene: scene as unknown as Phaser.Scene, images }
}

const spot: WildSpot = { id: 1, frame: WILD_FRAME.smallRock, position: vec2(4.5, 4), u: 4, v: 4 }
const rock = {} as Phaser.GameObjects.Image

describe('RockMarks', () => {
  it('shows gravel for a broken rock on untilled grass, hides it when tilled, and restores it on grass only if still broken', () => {
    const { scene, images } = fakeScene()
    const marks = new RockMarks(scene)

    marks.update(spot, null, 0, rock, false)
    expect(images).toHaveLength(1)
    expect(images[0]?.frame).toBe(ROCK_MARKS.rubbleFrame)
    expect(images[0]?.visible).toBe(true)

    marks.update(spot, null, 0, rock, true)
    expect(images).toHaveLength(1)
    expect(images[0]?.visible).toBe(false)

    marks.update(spot, null, 0, rock, false)
    expect(images[0]?.visible).toBe(true)

    marks.update(spot, WILD_FRAME.smallRock, 0, rock, false)
    expect(images[0]?.visible).toBe(false)
  })

  it('does not show gravel when a broken rock is already on a tilled cell', () => {
    const { scene, images } = fakeScene()
    const marks = new RockMarks(scene)

    marks.update(spot, null, 0, rock, true)
    expect(images).toHaveLength(0)
  })
})
