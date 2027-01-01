import { describe, expect, it } from 'vitest'
import {
  OCCLUDED_ALPHA,
  OCCLUDER_MIN_HEIGHT_PX,
  OCCLUDED_FOLIAGE_ALPHA,
  OCCLUSION_FADE_MS,
  OCCLUSION_HIDE_AFTER_MS,
  OCCLUSION_SHOW_AFTER_MS,
  REVEALING_ALPHA,
} from '../constants/render'
import type Phaser from 'phaser'
import { fadeToward, hidesFarmer, occludedAlphaOf, OcclusionFade } from './OcclusionFade'
import { depthOfFoot } from './depth'

const TREE = { x: 0, y: 0, width: 100, height: 200 }
const TREE_FOOT_Y = 200
const BODY = { x: 40, y: 120, width: 20, height: 52 }
const standing = (x: number, y: number) => ({ x, y, depth: depthOfFoot(y) })

describe('occlusion fade', () => {
  it('hides a farmer standing behind a piece whose picture covers them', () => {
    expect(hidesFarmer(TREE, TREE_FOOT_Y, BODY, 172)).toBe(true)
  })

  it('does not hide a farmer standing in front of the piece', () => {
    expect(hidesFarmer(TREE, TREE_FOOT_Y, { ...BODY, y: 180 }, 232)).toBe(false)
  })

  it('does not hide a farmer beside the piece', () => {
    expect(hidesFarmer(TREE, TREE_FOOT_Y, { ...BODY, x: 140 }, 172)).toBe(false)
  })

  it('fades all the way in OCCLUSION_FADE_MS and never overshoots', () => {
    expect(fadeToward(1, OCCLUDED_ALPHA, OCCLUSION_FADE_MS)).toBeCloseTo(OCCLUDED_ALPHA)
    expect(fadeToward(1, OCCLUDED_ALPHA, OCCLUSION_FADE_MS * 2)).toBe(OCCLUDED_ALPHA)
    expect(fadeToward(OCCLUDED_ALPHA, 1, OCCLUSION_FADE_MS / 2)).toBeCloseTo((1 + OCCLUDED_ALPHA) / 2)
  })

  it('fades foliage further than buildings', () => {
    expect(occludedAlphaOf('arvore')).toBe(OCCLUDED_FOLIAGE_ALPHA)
    expect(occludedAlphaOf('casa-pedra')).toBe(OCCLUDED_ALPHA)
  })

  it('fades a piece only where its picture is opaque over the farmer, and only after a short hold each way', () => {
    let boxX = TREE.x
    const image = {
      depth: depthOfFoot(TREE_FOOT_Y),
      alpha: 1,
      displayHeight: TREE.height,
      frame: { name: 'casa-pedra' },
      getBounds: () => ({ ...TREE, x: boxX }),
      setAlpha(value: number) {
        this.alpha = value
        return this
      },
    }
    const piece = image as unknown as Phaser.GameObjects.Image
    let opaque = false
    const fade = new OcclusionFade([piece], () => opaque)
    fade.update(OCCLUSION_FADE_MS, standing(50, 172))
    expect(image.alpha).toBe(1)
    opaque = true
    fade.update(OCCLUSION_HIDE_AFTER_MS / 2, standing(51, 172))
    expect(image.alpha).toBe(1)
    fade.update(OCCLUSION_HIDE_AFTER_MS / 2, standing(51, 172))
    fade.update(OCCLUSION_FADE_MS, standing(51, 172))
    expect(image.alpha).toBeCloseTo(OCCLUDED_ALPHA)
    expect(fade.hidingFarmer).toBe(true)
    opaque = false
    fade.update(OCCLUSION_SHOW_AFTER_MS / 2, standing(52, 172))
    expect(image.alpha).toBeCloseTo(OCCLUDED_ALPHA)
    fade.update(OCCLUSION_SHOW_AFTER_MS / 2, standing(52, 172))
    fade.update(OCCLUSION_FADE_MS, standing(52, 172))
    expect(image.alpha).toBe(1)
    expect(fade.hidingFarmer).toBe(false)

    // The farmer stands still as the house moves from beside them to in front.
    opaque = true
    boxX = TREE.x + TREE.width * 2
    fade.moved(piece)
    fade.update(OCCLUSION_HIDE_AFTER_MS, standing(52, 172))
    expect(fade.hidingFarmer).toBe(false)
    boxX = TREE.x
    fade.moved(piece)
    fade.update(OCCLUSION_HIDE_AFTER_MS, standing(52, 172))
    expect(fade.hidingFarmer).toBe(true)
  })
  it('hides by the picture a piece shows now: a planted sapling grown into a tree, then felled', () => {
    const image = {
      depth: depthOfFoot(TREE_FOOT_Y),
      alpha: 1,
      displayHeight: OCCLUDER_MIN_HEIGHT_PX - 1,
      frame: { name: 'arvore_nova' },
      getBounds: () => TREE,
      setAlpha(value: number) {
        this.alpha = value
        return this
      },
    }
    const piece = image as unknown as Phaser.GameObjects.Image
    const fade = new OcclusionFade([], () => true)
    fade.redrawn(piece)
    fade.update(OCCLUSION_HIDE_AFTER_MS, standing(50, 172))
    expect(fade.hidingFarmer).toBe(false)
    image.displayHeight = TREE.height
    fade.redrawn(piece)
    fade.update(OCCLUSION_HIDE_AFTER_MS, standing(50, 172))
    expect(fade.hidingFarmer).toBe(true)
    expect(image.alpha).toBeLessThan(1)
    image.displayHeight = OCCLUDER_MIN_HEIGHT_PX - 1
    fade.redrawn(piece)
    expect(fade.hidingFarmer).toBe(false)
    expect(image.alpha).toBe(1)
  })

  it('keeps the farmer in sight through a tree that falls from in front of them, until it has gone by', () => {
    const image = {
      active: true,
      depth: depthOfFoot(TREE_FOOT_Y),
      alpha: 1,
      displayHeight: TREE.height,
      frame: { name: 'arvore' },
      getBounds: () => TREE,
      setAlpha(value: number) {
        this.alpha = value
        return this
      },
    }
    const copy = image as unknown as Phaser.GameObjects.Image
    let isOver = true
    const fade = new OcclusionFade([], () => isOver)
    fade.update(16, standing(50, 172))
    fade.falling(copy)
    expect(image.alpha).toBe(OCCLUDED_FOLIAGE_ALPHA)
    fade.update(16, standing(50, 172))
    expect(image.alpha).toBe(OCCLUDED_FOLIAGE_ALPHA)
    isOver = false
    fade.update(OCCLUSION_FADE_MS, standing(50, 172))
    expect(image.alpha).toBe(1)
    // Its own fade on the ground is no business of this one.
    fade.update(16, standing(50, 172))
    image.alpha = 0.3
    fade.update(OCCLUSION_FADE_MS, standing(50, 172))
    expect(image.alpha).toBe(0.3)
  })

  it('shows what goes in the ground behind a crown for a while, with the farmer elsewhere', () => {
    const image = {
      depth: depthOfFoot(TREE_FOOT_Y),
      alpha: 1,
      displayHeight: TREE.height,
      frame: { name: 'arvore' },
      getBounds: () => TREE,
      setAlpha(value: number) {
        this.alpha = value
        return this
      },
    }
    const fade = new OcclusionFade([image as unknown as Phaser.GameObjects.Image], (_, x) => x < TREE.width)
    const farAway = standing(900, 900)
    fade.reveal(50, TREE_FOOT_Y + 10, 1000)
    fade.update(OCCLUSION_FADE_MS, farAway)
    expect(image.alpha).toBe(1)
    fade.reveal(50, TREE_FOOT_Y - 10, 1000)
    fade.update(OCCLUSION_FADE_MS * 2, farAway)
    expect(image.alpha).toBe(REVEALING_ALPHA)
    fade.update(1000, farAway)
    fade.update(OCCLUSION_FADE_MS * 2, farAway)
    expect(image.alpha).toBe(1)
  })

  it('tells how far a light spreads before a piece in front, never one behind, and when that may have changed', () => {
    const piece = (footY: number) =>
      ({
        depth: depthOfFoot(footY),
        visible: true,
        displayHeight: TREE.height,
        frame: { name: 'silo' },
        getBounds: () => TREE,
      }) as unknown as Phaser.GameObjects.Image
    const [coop, silo] = [piece(100), piece(200)]
    // The silo's picture starts at x = 50.
    const fade = new OcclusionFade([coop, silo], (_, x) => x >= 50)
    expect(fade.clearShare(coop, 60, 50, 20, 20)).toBe(0)
    expect(fade.clearShare(coop, 40, 50, 20, 20)).toBeCloseTo(0.4)
    expect(fade.clearShare(coop, 20, 50, 20, 20)).toBe(1)
    expect(fade.clearShare(silo, 60, 50, 20, 20)).toBe(1)
    const before = fade.version
    fade.moved(silo)
    expect(fade.version).not.toBe(before)
  })
})
