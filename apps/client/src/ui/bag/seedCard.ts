import type Phaser from 'phaser'
import { formatDuration, type CropSheet } from '@ff2/shared'
import { HUD_SCENE } from '../../constants/entryArt'
import { HUD_FONT_KEY } from '../../constants/entry'
import { PERK_TAG } from '../../constants/reputation'
import { ROLE_TAG, SEED_RECEIPT } from '../../constants/seedReceipt'
import { INFO_KEY, TEAR_HOLE } from '../../constants/seedTear'
import { addIcon } from '../icons'
import { dropFeel } from '../kit/feel'
import { paintSeedFacts, seedClock, startAt, type ReceiptLabel } from './seedFacts'
import type { TearState } from './tearPose'
import { roleTag } from './roleTag'
import { TornPaper } from './TornPaper'

/** What a seed's receipt is made of. */
interface SeedReceipt {
  hero: Phaser.GameObjects.Image
  /** The round key of the "i". */
  button: Phaser.GameObjects.Container
  crop: CropSheet
  /** The rows under the kind: a shop's price (#648), or what a harvest gives. */
  rows: Phaser.GameObjects.Container[]
  /** The price tag of a discount. */
  tag?: Phaser.GameObjects.Container
  /** Another seed was just picked, not only another quantity of it. */
  picked: boolean
}

/** A seed's first row: the slip with its kind, then the clock with how long it grows. */
function kindRow(scene: Phaser.Scene, crop: CropSheet, label: ReceiptLabel, lands: boolean) {
  const { left, kindY, clock, timeMax } = SEED_RECEIPT
  const slip = roleTag(scene, left, kindY, crop.role)
  if (lands) dropFeel(scene, slip, ROLE_TAG.lands)
  const clockLeft = left + slip.width + clock.before
  const time = label(formatDuration(crop.growMs), 0, kindY, timeMax)
  return [
    slip,
    seedClock(scene, clockLeft + clock.width / 2, kindY),
    startAt(time, clockLeft + clock.width + clock.after),
  ]
}

/**
 * A seed's receipt (Lucas 2026-12-28): its kind and growing time over its rows, on paper that the "i" tears off its facts
 * (Lucas 2026-12-26). The torn sheet covers the rows until it closes and never takes a touch from the action, the stepper
 * or the grid. `tear` is the caller's: a receipt drawn anew goes on from there.
 */
export function seedCard(
  scene: Phaser.Scene,
  detail: Phaser.GameObjects.Container,
  label: ReceiptLabel,
  tear: TearState,
  { hero, button, crop, rows, tag, picked }: SeedReceipt,
): TornPaper {
  const add = scene.add
  const paper = add.container()
  paper.add([hero.setX(SEED_RECEIPT.heroX), ...kindRow(scene, crop, label, picked), ...rows])
  if (tag) paper.add(tag)
  const info = add.container()
  info.add([
    add.image(0, 0, HUD_SCENE.closeButton).setDisplaySize(INFO_KEY.size, INFO_KEY.size),
    label('i', 0, 0, 25, HUD_FONT_KEY).setScale(INFO_KEY.letterScale),
  ])
  const close = add.container()
  close.add([
    add.image(0, 0, HUD_SCENE.closeButton).setDisplaySize(INFO_KEY.closeSize, INFO_KEY.closeSize),
    addIcon(scene, 0, 0, 'fechar').setDisplaySize(INFO_KEY.closeIcon, INFO_KEY.closeIcon),
  ])
  button.add([info, close])

  // On the torn strip the "i" goes as the tear passes under it; beside the name (a price tag, #784) at the tap.
  const onStrip = Math.abs(button.y - TEAR_HOLE.y) < TEAR_HOLE.height / 2
  const mark = (tearAt: number) => {
    const torn = onStrip ? tearAt < button.x : tear.open
    info.setVisible(!torn)
    close.setVisible(torn)
    // The price tag and the total under it reach a little past the hole's ragged foot: once the tear has passed them,
    // they are gone with the strip.
    tag?.setVisible(tearAt > tag.x - PERK_TAG.width / 2)
    for (const row of rows) row.setVisible(tearAt > row.x)
  }
  const torn = new TornPaper(scene, paper, tear, () => paintSeedFacts(scene, crop, label), mark)
  const at = detail.list.indexOf(button)
  detail.addAt([paper, torn.under], at)
  detail.add(torn.strip)
  return torn
}
