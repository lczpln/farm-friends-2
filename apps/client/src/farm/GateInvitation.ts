import { atDensity, DANCE, FARM_MSG, rehearsalSpot, tileToWorld, vec2, type PlayerDoc, type Vec2 } from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import { DEPTH } from '../constants/depth'
import { LETTER_SCENE } from '../constants/entryArt'
import { LETTER_DEPTH, LETTER_LOOK } from '../constants/mailbox'
import { CONTINUE_MARK, LABEL_FONT_KEY, UI_DEPTH } from '../constants/ui'
import { sendIfOpen } from '../net/sendIfOpen'
import { addText } from '../ui/entryText'
import { addIcon } from '../ui/icons'
import { prefersReducedMotion } from '../ui/kit/feel'
import type { Toast } from '../ui/kit/Toast'

const RETRY_MS = 2500

export class GateInvitation {
  private readonly spot: Vec2
  private readonly marks: Phaser.GameObjects.Image[]
  private askedAt?: number
  private open = false

  constructor(
    private readonly scene: Phaser.Scene,
    entrance: Vec2,
    private readonly room: Room,
    private readonly doc: PlayerDoc,
  ) {
    this.spot = rehearsalSpot(entrance)
    const { x, y } = tileToWorld(this.spot.x, this.spot.y, vec2())
    const mark = (id: string, dx: number, dy: number, angle: number, size: number) => {
      return addIcon(scene, x + atDensity(dx), y + atDensity(dy), id)
        .setDisplaySize(atDensity(size), atDensity(size))
        .setAngle(angle)
        .setDepth(DEPTH.flatPieces)
    }
    this.marks = [
      mark('pegada-botina', 31, -3, -112, 10),
      mark('pegada-botina', 22, 4, -116, 10),
      mark('pegada-lobo', 11, 4, -105, 11),
      mark('carta', 0, 0, -12, 13),
    ]
  }

  get isOpen() {
    return this.open
  }

  update(position: Vec2, toast: Toast, audio: GameAudio) {
    if (this.marks.length === 0 || toast.shownText !== null || this.doc.energy.sleep) return
    if (!this.doc.story.seen.includes(DANCE.note)) {
      if (Math.hypot(position.x - this.spot.x, position.y - this.spot.y) > DANCE.reach) return
      const now = this.scene.time.now
      if (this.askedAt !== undefined && now - this.askedAt < RETRY_MS) return
      if (sendIfOpen(this.room, FARM_MSG.readInvitation, {})) this.askedAt = now
      return
    }
    for (const mark of this.marks) mark.destroy()
    this.marks.length = 0
    if (this.askedAt !== undefined) this.unfold(audio)
  }

  /** An unsigned note. Keep the paper up until tapped, with the crease between the two parts. */
  private unfold(audio: GameAudio): void {
    this.open = true
    const { scene } = this
    const { motion } = LETTER_LOOK
    const still = prefersReducedMotion()
    const { width, height } = scene.scale
    const x = Math.round(width / 2),
      y = Math.round(height / 2)
    const dim = scene.add
      .rectangle(x, y, width, height, 0, 0)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + LETTER_DEPTH.dim)
      .setInteractive()
    const words = (text: string, at: number) =>
      addText(scene, 0, atDensity(at), LABEL_FONT_KEY, text, 0.5, 0.5).setCenterAlign()
    const paper = scene.add
      .container(x, y, [
        scene.add.image(0, 0, LETTER_SCENE.paper),
        addIcon(scene, 0, atDensity(-58), 'laco-xadrez').setScale(2).setAngle(-8),
        words('Ensaio no coreto.', -33),
        words('Entrar pela esquerda.', -16),
        words('O Cedinho ainda\nlembra os passos.', 23),
        addIcon(scene, atDensity(38), atDensity(55), 'pegada-botina').setAngle(-20),
        addIcon(scene, atDensity(49), atDensity(48), 'pegada-lobo').setAngle(11),
        words(CONTINUE_MARK, 64),
      ])
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + LETTER_DEPTH.paper)
    const rise = still ? 0 : motion.riseFrom
    const duration = still ? 0 : motion.inMs
    paper.setY(y + rise).setScale(1, still ? 1 : 0)
    scene.tweens.add({ targets: dim, fillAlpha: motion.dimAlpha, duration })
    scene.tweens.add({
      targets: paper,
      y,
      scaleY: 1,
      duration,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        dim.once('pointerup', () => {
          audio.play(SOUND.close)
          const duration = still ? 0 : motion.outMs
          scene.tweens.add({ targets: dim, fillAlpha: 0, duration })
          scene.tweens.add({
            targets: paper,
            scaleY: still ? 1 : 0,
            y: y + rise,
            duration,
            ease: 'Quad.easeIn',
            onComplete: () => {
              dim.destroy()
              paper.destroy()
              this.open = false
            },
          })
        })
      },
    })
    audio.play(SOUND.letter)
  }
}
