import { FARM_REFUSAL, tileToWorld, vec2, type Vec2, type WildSheet } from '@ff2/shared'
import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import { BAG_FULL_SHAKE } from '../constants/interaction'
import { needTierText, TOO_WEAK_FEEL, toolTierIcon } from '../constants/wilds'
import type { GameFeedback } from '../state/GameFeedback'
import { shakeFeel } from '../ui/kit/feel'
import type { ClearingRefusal } from './FarmerChores'

export interface RefusalParts {
  scene: Phaser.Scene
  audio: GameAudio
  feedback: GameFeedback
  /** A world point on the screen. */
  toScreen: (world: Vec2) => Vec2
}

/** A thing the farmer cannot clear. */
export interface RefusedThing {
  image: Phaser.GameObjects.Image | undefined
  /** Where it stands (tiles), for one with no image. */
  foot: Vec2
  /** The tool it asks for. */
  needs?: Pick<WildSheet, 'tool' | 'minTier'>
}

/** Shows on a thing why it cannot be cleared: it shakes, and what is missing is said over its top. */
export function refuseThing(parts: RefusalParts, { image, foot, needs }: RefusedThing, refusal: ClearingRefusal): void {
  const { scene, audio, feedback, toScreen } = parts
  const top = image
    ? { x: image.x, y: image.y - image.displayHeight * image.originY }
    : tileToWorld(foot.x, foot.y, vec2())
  const { x: screenX, y: screenY } = toScreen(top)
  if (image) shakeFeel(scene, [image], BAG_FULL_SHAKE)
  if (refusal === FARM_REFUSAL.bagFull) feedback.emit('bagFull', { screenX, screenY })
  else if (refusal === FARM_REFUSAL.noEnergy) feedback.emit('noEnergy', {})
  else if (refusal === FARM_REFUSAL.toolTooWeak && needs?.tool) {
    const { tool, minTier } = needs
    const note = { text: needTierText(minTier), iconId: toolTierIcon(tool, minTier), holdMs: TOO_WEAK_FEEL.noteHoldMs }
    feedback.emit('toolMissing', { ...note, screenX, screenY })
  } else audio.play(SOUND.denied)
}
