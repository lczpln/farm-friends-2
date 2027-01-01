import type { Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { PIECES_ATLAS_KEY } from '../constants/assets'
import { GRIND_MS, GRIND_TURNS } from '../constants/coop'
import { DEPTH } from '../constants/depth'
import { EFFECT, PIECE_SQUASH } from '../constants/effects'
import { WELL_SPLASH, WELL_USE } from '../constants/farm'
import { squashFeel } from '../ui/kit/feel'
import type { WorkEffects } from './WorkEffects'

/** How the farm's well and machines answer whoever uses them: the same for them and for who watches (Lucas 2026-12-26). */

type Image = Phaser.GameObjects.Image
/** Drawings of the mill in one turn. */
const MILL_FRAMES = 4

/** The mill turns; `done` runs once it stands still, if it is still there. */
export function turnMill(scene: Phaser.Scene, mill: Image, done: () => void): void {
  scene.tweens.addCounter({
    from: 0,
    to: GRIND_TURNS * MILL_FRAMES,
    duration: GRIND_MS,
    onUpdate: (turn) => {
      if (mill.active) mill.setFrame(`moedor_girar ${Math.floor(turn.getValue() ?? 0) % MILL_FRAMES}`)
    },
    onComplete: () => {
      if (mill.active) mill.setFrame('moedor')
      done()
    },
  })
}

/** What a machine made comes out of it by its `loop` (added by Processors), if it has one; `done` runs once it is out. */
export function comeOut(scene: Phaser.Scene, machine: Image, loop: string | undefined, done: () => void): void {
  if (!loop) {
    squashFeel(scene, machine, PIECE_SQUASH)
    return done()
  }
  const pop = scene.add
    .sprite(machine.x, machine.y, PIECES_ATLAS_KEY, `${loop} 0`)
    .setScale(machine.scaleX)
    .setDepth(DEPTH.names + 1)
  pop.once('animationcomplete', () => {
    pop.destroy()
    done()
  })
  pop.play(loop)
}

/** Water is drawn: the well squashes and splashes over its rim, on the farmer's side (tiles). */
export function splashWell(
  scene: Phaser.Scene,
  effects: WorkEffects,
  image: Image | undefined,
  { x, y }: Vec2,
  farmer: Vec2,
): void {
  if (image) squashFeel(scene, image, PIECE_SQUASH)
  const { splashToward, rimLift } = WELL_USE
  effects.spray(EFFECT.drop, x + (farmer.x - x) * splashToward, y + (farmer.y - y) * splashToward, rimLift, WELL_SPLASH)
}
