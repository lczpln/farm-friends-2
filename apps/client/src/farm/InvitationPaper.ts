import type Phaser from 'phaser'
import { atDensity } from '@ff2/shared'
import { SOUND } from '../constants/audio'
import { LETTER_SCENE } from '../constants/entryArt'
import { LETTER_DEPTH, LETTER_LOOK } from '../constants/mailbox'
import { CONTINUE_MARK, LABEL_FONT_KEY, UI_DEPTH } from '../constants/ui'
import { addText } from '../ui/entryText'
import { addIcon } from '../ui/icons'
import { prefersReducedMotion } from '../ui/kit/feel'
import { GameWindow } from '../ui/window/GameWindow'

/** The unsigned note found at the gate, up until tapped, with the crease between its two parts. */
export class InvitationPaper extends GameWindow {
  private readonly paper: Phaser.GameObjects.Container
  private readonly isStill = prefersReducedMotion()
  private isUnfolding = false

  constructor(
    scene: Phaser.Scene,
    private readonly play: (key: string) => void,
  ) {
    const { dimColour, dimAlpha } = LETTER_LOOK.motion
    super(scene, { colour: dimColour, alpha: dimAlpha, depth: UI_DEPTH + LETTER_DEPTH.dim })
    const words = (text: string, at: number) =>
      addText(scene, 0, atDensity(at), LABEL_FONT_KEY, text, 0.5, 0.5).setCenterAlign()
    this.paper = scene.add
      .container(0, 0, [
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
      .setVisible(false)
  }

  override get isClosable(): boolean {
    return !this.isUnfolding
  }

  unfold(): void {
    const { motion } = LETTER_LOOK
    const ms = this.isStill ? 0 : motion.inMs
    this.opened()
    this.fitScreen()
    this.isUnfolding = true
    this.backdrop?.fadeIn(ms)
    const { y } = this.paper
    this.paper.setVisible(true).setY(y + this.rise)
    this.paper.scaleY = this.isStill ? 1 : 0
    this.scene.tweens.add({
      targets: this.paper,
      y,
      scaleY: 1,
      duration: ms,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        this.isUnfolding = false
      },
    })
    this.play(SOUND.letter)
  }

  close(): void {
    const ms = this.isStill ? 0 : LETTER_LOOK.motion.outMs
    this.closed()
    this.play(SOUND.close)
    this.backdrop?.fadeOut(ms)
    this.scene.tweens.add({
      targets: this.paper,
      scaleY: this.isStill ? 1 : 0,
      y: this.paper.y + this.rise,
      duration: ms,
      ease: 'Quad.easeIn',
      onComplete: () => this.paper.setVisible(false),
    })
  }

  fitScreen(): void {
    const { width, height } = this.scene.scale
    this.scene.tweens.killTweensOf(this.paper)
    this.isUnfolding = false
    this.paper.setPosition(Math.round(width / 2), Math.round(height / 2)).setScale(1)
  }

  private get rise(): number {
    return this.isStill ? 0 : LETTER_LOOK.motion.riseFrom
  }
}
