import Phaser from 'phaser'
import { REMOTE_DELAY_MS } from '../constants/net'
import { DANILO_EMPTY_BOX } from '../constants/danilo'
import { ICONS_KEY } from '../constants/entry'
import { iconFrame } from '../ui/icons'
import { LIGHT_MAP_DEPTH } from '../constants/lighting'

type WorldPoint = { x: number; y: number }

/** What the emptying moves: the box's picture, Danilo's sprite, his foot and his name tag. */
export interface BoxToSackParts {
  box: Phaser.GameObjects.Image
  body: Phaser.GameObjects.Sprite
  foot: WorldPoint
  tag: { setAlpha: (alpha: number) => unknown }
  /** A puff of dust on the ground at a world point. */
  dust: (at: WorldPoint) => void
}

/**
 * Danilo empties the box into his sack (critic r3): the box squashes with a rebound and puffs dust, what he took flies
 * in small arcs, in the world, from the box to his shoulder (under his name tag, faded meanwhile), and he hefts the
 * sack as each lands. Returns when the last item lands (ms), so the coins can follow from him after.
 */
export function emptyBoxIntoSack(scene: Phaser.Scene, parts: BoxToSackParts, itemIds: readonly string[]): number {
  const look = DANILO_EMPTY_BOX
  const kinds = [...new Set(itemIds)].slice(0, look.maxIcons)
  // Let the interpolated walk finish, then dip toward the box. The first item leaves at full reach.
  const { reach } = look
  scene.time.delayedCall(REMOTE_DELAY_MS, () => {
    const direction = Math.sign(parts.box.x - parts.body.x)
    scene.tweens.add({
      targets: parts.body,
      angle: direction * reach.degrees,
      scaleY: parts.body.scaleY * reach.scaleY,
      duration: reach.ms,
      ease: 'Sine.easeInOut',
      yoyo: true,
    })
  })
  const pickupMs = REMOTE_DELAY_MS + reach.ms
  parts.tag.setAlpha(look.tagAlpha)
  const each = Math.max(1, kinds.length)
  for (let i = 0; i < each; i++) {
    scene.time.delayedCall(pickupMs + i * look.everyMs, () => {
      if (i === 0) parts.dust({ x: parts.box.x, y: parts.box.y })
      squashWithRebound(scene, parts.box)
      const itemId = kinds[i]
      if (itemId) flyToShoulder(scene, parts, itemId)
    })
  }
  const doneMs = pickupMs + (each - 1) * look.everyMs + look.flight.ms
  scene.time.delayedCall(doneMs + look.tagBackAfterMs, () => parts.tag.setAlpha(1))
  return doneMs
}

/** Down by the squash share, back up past rest by the rebound, then settled (its foot stays on the ground). */
function squashWithRebound(scene: Phaser.Scene, box: Phaser.GameObjects.Image): void {
  const { squash, rebound, downMs, upMs, settleMs } = DANILO_EMPTY_BOX.boxSquash
  scene.tweens.killTweensOf(box)
  box.setScale(1)
  scene.tweens.chain({
    targets: box,
    tweens: [
      { scaleY: 1 - squash, scaleX: 1 + squash * 0.6, duration: downMs, ease: 'Quad.easeOut' },
      { scaleY: 1 + rebound, scaleX: 1 - rebound * 0.6, duration: upMs, ease: 'Quad.easeOut' },
      { scaleY: 1, scaleX: 1, duration: settleMs, ease: 'Sine.easeInOut' },
    ],
  })
}

/** One item in a small arc from the box's top to his shoulder, drawn over the night and under his tag; he hefts the sack. */
function flyToShoulder(scene: Phaser.Scene, parts: BoxToSackParts, itemId: string): void {
  const { flight, shoulderAboveFoot, boxTopAboveFoot, heft } = DANILO_EMPTY_BOX
  const from = { x: parts.box.x, y: parts.box.y - boxTopAboveFoot }
  const icon = scene.add
    .image(from.x, from.y, ICONS_KEY, iconFrame(scene, itemId))
    .setScale(flight.scale)
    // over the night's light map (critic r4 proof: dimmed, they vanished at night) and under the names
    .setDepth(LIGHT_MAP_DEPTH + DANILO_EMPTY_BOX.flightOverLightMap)
  const t = { at: 0 }
  scene.tweens.add({
    targets: t,
    at: 1,
    duration: flight.ms,
    ease: 'Sine.easeIn',
    onUpdate: () => {
      const toX = parts.foot.x
      const toY = parts.foot.y - shoulderAboveFoot
      const lift = Math.sin(t.at * Math.PI) * flight.arc
      icon.setPosition(
        Math.round(Phaser.Math.Linear(from.x, toX, t.at)),
        Math.round(Phaser.Math.Linear(from.y, toY, t.at) - lift),
      )
      icon.setScale(Phaser.Math.Linear(flight.scale, flight.endScale, t.at))
    },
    onComplete: () => {
      icon.destroy()
      const rest = parts.body.scaleY
      scene.tweens.add({
        targets: parts.body,
        scaleY: rest * heft.scaleY,
        duration: heft.ms,
        yoyo: true,
        ease: 'Quad.easeOut',
        onComplete: () => parts.body.setScale(parts.body.scaleX, rest),
      })
    },
  })
}
