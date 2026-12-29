import { TILE_HEIGHT } from '@ff2/shared'
import type Phaser from 'phaser'
import { expect, it, vi } from 'vitest'
import { CONFETTI } from '../constants/gateDecorations'
import { GateConfetti } from './GateConfetti'

/** The farm's ground ends this far before the gate's line (world px). */
const GROUND_BEFORE_GATE = TILE_HEIGHT / 2

function fixture() {
  const lying: { x: number; y: number }[] = []
  const bit = () => {
    const at = { x: 0, y: 0 }
    lying.push(at)
    const image = {
      setDepth: () => image,
      setVisible: () => image,
      setPosition: (x: number, y: number) => (Object.assign(at, { x, y }), image),
      setAlpha: () => image,
    }
    return image
  }
  const made = vi.fn(bit)
  const confetti = new GateConfetti({ add: { rectangle: made } } as unknown as Phaser.Scene, 'farm')
  const gate = { x: 0, y: 0, visible: true }
  const far = { x: CONFETTI.reach.farm * 3, y: 0 }
  const near = { x: 0, y: 0 }
  const seen = (...feet: { x: number; y: number }[]) => {
    confetti.update(100, [gate], feet)
    return confetti.count
  }
  const wait = (ms: number, ...feet: { x: number; y: number }[]) => confetti.update(ms, [gate], feet)
  return { seen, near, far, wait, made, lying }
}

it('greets who comes by, not who was already there', () => {
  const { seen, near, far } = fixture()
  expect(seen(near, far)).toBe(0)
  expect(seen(near, far)).toBe(0)
  expect(seen(near, near)).toBe(CONFETTI.count)
})

it('rests before it throws again, and uses the bits that are gone', () => {
  const { seen, near, far, wait, made } = fixture()
  seen(far)
  expect(seen(near)).toBe(CONFETTI.count)
  seen(far)
  expect(seen(near)).toBe(CONFETTI.count)
  wait(CONFETTI.livesFor * 1000, far)
  expect(seen(near)).toBe(CONFETTI.count)
  expect(made).toHaveBeenCalledTimes(CONFETTI.count)
})

it("lands on the farm's ground, never past its edge", () => {
  const { seen, near, far, wait, lying } = fixture()
  seen(far)
  seen(near)
  for (let n = 0; n < 250; n++) wait(16, near)
  const beyond = lying.map(({ x, y }) => y - x * CONFETTI.from.slope)
  expect(Math.max(...beyond)).toBeLessThan(GROUND_BEFORE_GATE)
})
