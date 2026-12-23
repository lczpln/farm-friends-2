import { GATE_PLAQUE_ART } from '../constants/entryArt'
import { GATE_TAG } from '../constants/trail'
import { atDensity } from '@ff2/shared'

/** A gate plaque's parts around its tail's tip at (0, 0), in local px (up is negative). */
export interface GatePlaqueLayout {
  plank: { left: number; top: number; width: number; height: number }
  medallion: { x: number; y: number; radius: number }
  /** The owner's plate, centred on its own x (it slides under the plank to stay over the mailbox). */
  plate: { top: number; width: number; height: number }
  /** How far the plate may slide left and right of the plaque's middle, staying under the plank. */
  slide: number
  /** How far the tail may then move under the plate. */
  tailSlide: number
  /** The whole plaque's reach left, right and up of the tail's tip, the sprig included. */
  extent: { left: number; right: number; up: number }
}

/** Lays a plaque out for its two names' widths: the letters' middle is over the tail, the medallion left of them. */
export function gatePlaqueLayout(farmWidth: number, ownerWidth: number, sprigSize: number): GatePlaqueLayout {
  const { padX, platePadX, plateLap, plateCorner, tailHeight, tailHalf, rimPx, sprig } = GATE_TAG
  const plankHeight = atDensity(GATE_PLAQUE_ART.farm.h)
  const plateHeight = atDensity(GATE_PLAQUE_ART.owner.h)
  const radius = atDensity(GATE_PLAQUE_ART.medallion.w) / 2
  const plateWidth = Math.ceil((ownerWidth + platePadX * 2) / 2) * 2
  /** Half the wood right of the medallion: it holds the farm's name, and the whole plate under it. */
  const half = Math.ceil(Math.max(farmWidth / 2 + padX, plateWidth / 2 + padX))
  const plateTop = -tailHeight - rimPx - plateHeight
  const top = plateTop + plateLap - plankHeight
  const middleY = top + plankHeight / 2
  const medallionX = -half - radius
  return {
    plank: { left: medallionX, top, width: half - medallionX, height: plankHeight },
    medallion: { x: medallionX, y: middleY, radius },
    plate: { top: plateTop, width: plateWidth, height: plateHeight },
    slide: half - padX - plateWidth / 2,
    tailSlide: plateWidth / 2 - plateCorner - tailHalf,
    extent: {
      left: radius - medallionX,
      right: Math.max(half, half - sprig.in + sprigSize / 2),
      up: Math.max(radius - middleY, sprig.up + sprigSize / 2 - top),
    },
  }
}

const clamp = (value: number, reach: number): number => Math.min(Math.max(value, -reach), reach)

/**
 * Where the plate and its tail go when the plaque is held inside the screen, `dx` px away from its mailbox: the plate
 * slides under the plank first, then the tail under the plate, so the tip keeps pointing at the mailbox.
 */
export function pointPlate(
  layout: Pick<GatePlaqueLayout, 'slide' | 'tailSlide'>,
  dx: number,
): { plate: number; tail: number } {
  const plate = Math.round(clamp(dx, layout.slide))
  return { plate, tail: Math.round(clamp(dx - plate, layout.tailSlide)) }
}
