import type Phaser from 'phaser'
import { formatDuration, type CropSheet } from '@ff2/shared'
import { HUD_SCENE } from '../../constants/entryArt'
import { HUD_FONT_KEY } from '../../constants/entry'
import { PERK_TAG } from '../../constants/reputation'
import { INFO_KEY, TEAR_HOLE } from '../../constants/seedTear'
import { addIcon } from '../icons'
import { paintSeedFacts, seedClock, type ReceiptLabel } from './seedFacts'
import type { TearState } from './tearPose'
import { roleTag } from './roleTag'
import { TornPaper } from './TornPaper'

export const SEED_HERO_X = 37
/** The Bolsa's rows under the kind's slip: the clock starts with the slip, both lines with the first word. */
const BASE_TIME = { clockX: 83, wordsX: 100, max: 138, y: [325, 352] } as const

/**
 * A seed's receipt: its kind (Lucas 2026-12-28) over its base time (the Bolsa) or, in a shop, its price rows (`front`, #648), on paper that the "i"
 * tears off its facts (Lucas 2026-12-26), with its price `tag`. The torn sheet covers the rows until it closes and never takes a touch
 * from the action, the stepper or the grid. `tear` is the caller's: a receipt drawn anew goes on from there.
 */
export function seedCard(
  scene: Phaser.Scene,
  detail: Phaser.GameObjects.Container,
  hero: Phaser.GameObjects.Image,
  button: Phaser.GameObjects.Container,
  crop: CropSheet,
  label: ReceiptLabel,
  tear: TearState,
  front?: Phaser.GameObjects.GameObject[],
  tag?: Phaser.GameObjects.Container,
): TornPaper {
  const add = scene.add
  const paper = add.container()
  paper.add([
    hero.setX(SEED_HERO_X),
    ...(front ?? [
      seedClock(scene, BASE_TIME.clockX, BASE_TIME.y[0]),
      ...['Tempo base', formatDuration(crop.growMs)].map((words, row) => {
        const written = label(words, 0, BASE_TIME.y[row]!, BASE_TIME.max)
        return written.setX(written.x + BASE_TIME.wordsX + Math.round(written.displayWidth / 2))
      }),
    ]),
    roleTag(scene, crop.role),
  ])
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
    // The price tag reaches a little past the hole's ragged end: once the tear has passed it, it is gone with the strip.
    tag?.setVisible(tearAt > tag.x - PERK_TAG.width / 2)
  }
  const torn = new TornPaper(scene, paper, tear, () => paintSeedFacts(scene, crop, label), mark)
  const at = detail.list.indexOf(button)
  detail.addAt([paper, torn.under], at)
  detail.add(torn.strip)
  return torn
}
