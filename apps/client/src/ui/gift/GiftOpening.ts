import { FARM_REFUSAL, type CommandOutcome, type GiftMail, type ReadMail } from '@ff2/shared'
import Phaser from 'phaser'
import { SOUND } from '../../constants/audio'
import { GIFT_FEEL, GIFT_ICON, GIFT_OPEN as look } from '../../constants/gifts'
import { BUBBLE_FEEL } from '../../constants/interaction'
import { LETTER_DEPTH, LETTER_LOOK, LETTER_TEXT } from '../../constants/mailbox'
import { LABEL_FONT_KEY, QUALITY_STAR_ICON, UI_DEPTH } from '../../constants/ui'
import { FriendBook } from '../../state/FriendBook'
import type { BagPanel } from '../BagPanel'
import type { FriendPortraits } from '../friends/FriendPortraits'
import { addIcon } from '../icons'
import { FlyingIcons, type ScreenPoint } from '../kit/FlyingIcons'
import { GameWindow } from '../window/GameWindow'

interface OpeningParts {
  play: (id: string) => void
  bag: BagPanel
  bagFull: (x: number, y: number) => void
}

export function addSender(
  scene: Phaser.Scene,
  portraits: FriendPortraits,
  parent: Phaser.GameObjects.Container,
  name: string,
  x: number,
  y: number,
  radius: number,
): void {
  const friend = FriendBook.of(scene.game).list.friends.find((f) => f.name === name)
  if (!friend) return
  void portraits.portraitOf(friend.look).then((key) => {
    if (!key || !parent.active) return
    parent.add([
      scene.add.circle(x, y, radius + 2, LETTER_LOOK.ink),
      scene.add.circle(x, y, radius, 0xf3dbae),
      scene.add.image(x, y, key).setDisplaySize(2 * radius, 2 * radius),
    ])
  })
}

/** A present opens over the farm: it comes out of the mailbox, and a tap on it lets the thing out. */
export class GiftOpening extends GameWindow {
  private layer?: Phaser.GameObjects.Container
  private readonly flying: FlyingIcons
  private waiting = false
  /** What a tap does now, wherever it lands (undefined: Esc, as one beside the present). */
  private tapped?: (pointer?: Phaser.Input.Pointer) => void
  /** The middle of the screen as the show began. */
  private middle = { x: 0, y: 0 }

  constructor(
    scene: Phaser.Scene,
    private readonly parts: OpeningParts,
    private readonly portraits: FriendPortraits,
  ) {
    const { dimColour, dimAlpha } = LETTER_LOOK.motion
    super(scene, { colour: dimColour, alpha: dimAlpha, depth: UI_DEPTH + LETTER_DEPTH.paper + 1 })
    this.flying = new FlyingIcons(scene, UI_DEPTH + LETTER_DEPTH.paper + 2)
  }
  get ready() {
    return this.waiting
  }

  /** Only while the present waits: it goes back to the mailbox. */
  override get isClosable(): boolean {
    return this.waiting
  }

  close(): void {
    this.tapped?.()
  }

  fitScreen(): void {
    const { width, height } = this.scene.scale
    this.layer?.setPosition(Math.round(width / 2) - this.middle.x, Math.round(height / 2) - this.middle.y)
  }

  protected override tappedBeside(pointer: Phaser.Input.Pointer): void {
    this.tapped?.(pointer)
  }

  show(gift: GiftMail, from: ScreenPoint, collect: () => CommandOutcome, done: (mail?: ReadMail) => void): void {
    if (this.layer) return
    const { scene, parts } = this
    const { width, height } = scene.scale
    const x = Math.round(width / 2),
      y = Math.round(height / 2)
    this.middle = { x, y }
    this.opened()
    this.backdrop?.fadeIn(look.riseMs)
    const box = addIcon(scene, from.x, from.y, GIFT_ICON.gift)
    const title = scene.add.container(x, y + look.senderY).setAlpha(0)
    const name = scene.add.bitmapText(0, 0, LABEL_FONT_KEY, LETTER_TEXT.from(gift.fromName)).setOrigin(0.5)
    if (name.width > look.nameWidth) name.setScale(look.nameWidth / name.width)
    title.add([
      scene.add
        .rectangle(0, 0, name.displayWidth + look.headGap, look.headGap * 1.5, 0xf4deaf)
        .setStrokeStyle(2, LETTER_LOOK.ink),
      name,
    ])
    addSender(
      scene,
      this.portraits,
      title,
      gift.fromName,
      -name.displayWidth / 2 - look.headGap,
      0,
      LETTER_LOOK.headRadius,
    )
    const layer = scene.add
      .container(0, 0, [box, title])
      .setDepth(UI_DEPTH + LETTER_DEPTH.paper + 1)
      .setScrollFactor(0)
    this.layer = layer
    const finish = (mail?: ReadMail) => {
      this.tapped = undefined
      this.backdrop?.fadeOut(LETTER_LOOK.motion.outMs)
      scene.tweens.add({
        targets: layer,
        alpha: 0,
        duration: LETTER_LOOK.motion.outMs,
        onComplete: () => {
          layer.destroy()
          this.layer = undefined
          this.closed()
          done(mail)
        },
      })
    }
    const flight = { t: 0 }
    scene.tweens.add({
      targets: flight,
      t: 1,
      duration: look.riseMs,
      ease: 'Sine.easeOut',
      onUpdate: () => {
        box.setPosition(
          Phaser.Math.Linear(from.x, x, flight.t),
          Phaser.Math.Linear(from.y, y, flight.t) - Math.sin(Math.PI * flight.t) * look.arc,
        )
        box.setScale(Phaser.Math.Linear(1, look.scale, flight.t))
      },
      onComplete: () => {
        scene.tweens.add({ targets: title, alpha: 1, duration: look.squashMs })
        scene.tweens.add({
          targets: box,
          scaleX: look.scale * 1.12,
          scaleY: look.scale * 0.88,
          duration: look.squashMs,
          yoyo: true,
          onComplete: () => {
            this.waiting = true
            scene.tweens.add({
              targets: box,
              y: y - look.bob,
              yoyo: true,
              repeat: -1,
              ease: 'Sine.easeInOut',
              duration: look.bobMs,
            })
          },
        })
      },
    })
    const back = () =>
      scene.tweens.add({
        targets: box,
        x: from.x,
        y: from.y,
        angle: 0,
        scale: 1,
        duration: look.riseMs,
        onComplete: () => finish(),
      })
    const reveal = (mail: ReadMail) => {
      box.setVisible(false)
      title.setVisible(false)
      parts.play(SOUND.open)
      this.burst(layer, x, y)
      const item = addIcon(scene, x, y, gift.itemId).setScale(0)
      const count = scene.add.bitmapText(x, y + look.countY, LABEL_FONT_KEY, '1').setOrigin(0.5)
      layer.add([
        item,
        scene.add.circle(x, y + look.countY, look.headGap * 0.65, 0xf4deaf).setStrokeStyle(2, LETTER_LOOK.ink),
        count,
      ])
      for (let i = 0; i < gift.quality; i++)
        layer.add(
          addIcon(scene, x + (i - (gift.quality - 1) / 2) * look.starGap, y + look.starY, QUALITY_STAR_ICON).setScale(
            look.starScale,
          ),
        )
      parts.play(SOUND.itemIn)
      scene.tweens.chain({
        targets: item,
        tweens: [
          {
            scale: look.itemScale * look.overshoot,
            y: y - look.float,
            duration: look.popMs * 0.65,
            ease: 'Quad.easeOut',
          },
          { scale: look.itemScale, duration: look.popMs * 0.35 },
        ],
      })
      const counter = { n: 1 }
      scene.tweens.add({
        targets: counter,
        n: gift.qty,
        duration: look.countMs,
        onUpdate: () => count.setText(String(Math.round(counter.n))),
      })
      let sent = false
      const send = () => {
        if (sent) return
        sent = true
        layer.setVisible(false)
        const copies = Math.min(gift.qty, look.maxCopies)
        let landed = 0
        this.flying.fly(
          gift.itemId,
          { x: item.x, y: item.y },
          () => parts.bag.buttonCentre(),
          copies,
          () => {
            if (++landed !== copies) return
            parts.bag.pulseButton()
            parts.play(SOUND.toolStowed)
            finish(mail)
          },
          { ms: GIFT_FEEL.flyMs, arc: GIFT_FEEL.arc, startScale: look.itemScale, endScale: 1 },
        )
      }
      this.tapped = send
      scene.time.delayedCall(look.countMs + look.holdMs, send)
    }
    this.tapped = (pointer) => {
      if (!this.waiting) return
      this.waiting = false
      scene.tweens.killTweensOf(box)
      if (!pointer || !box.getBounds().contains(pointer.x, pointer.y)) {
        back()
        return
      }
      const { readMail: mail, refusal } = collect()
      if (!mail) {
        if (refusal !== FARM_REFUSAL.bagFull) {
          back()
          return
        }
        parts.bagFull(x, y - box.displayHeight / 2)
        scene.tweens.add({ targets: box, x: x + look.shake, duration: look.shakeMs, yoyo: true, repeat: 2 })
        scene.time.delayedCall(look.refusalMs, back)
        return
      }
      scene.tweens.chain({
        targets: box,
        tweens: [
          ...look.wobble.map((angle) => ({
            angle: { from: -angle, to: angle },
            duration: look.wobbleMs,
            onStart: () => parts.play(SOUND.tap),
          })),
          { angle: 0, scale: look.scale * look.swell, duration: look.swellMs },
        ],
        onComplete: () => reveal(mail),
      })
    }
  }

  private burst(layer: Phaser.GameObjects.Container, x: number, y: number): void {
    for (let i = 0; i < BUBBLE_FEEL.specks; i++) {
      const a = (i * 2 * Math.PI) / BUBBLE_FEEL.specks
      const s = this.scene.add.rectangle(
        x,
        y,
        BUBBLE_FEEL.speckSize * 2,
        BUBBLE_FEEL.speckSize,
        BUBBLE_FEEL.speckColours[i % 3],
      )
      layer.add(s)
      this.scene.tweens.add({
        targets: s,
        x: x + Math.cos(a) * look.burstRadius,
        y: y + Math.sin(a) * look.burstRadius,
        angle: 180,
        alpha: 0,
        duration: BUBBLE_FEEL.speckMs,
        ease: 'Quad.easeOut',
      })
    }
  }
}
