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

export class GiftOpening {
  private layer?: Phaser.GameObjects.Container
  private readonly flying: FlyingIcons
  private waiting = false

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly parts: OpeningParts,
    private readonly portraits: FriendPortraits,
  ) {
    this.flying = new FlyingIcons(scene, UI_DEPTH + LETTER_DEPTH.paper + 2)
  }
  get isOpen() {
    return !!this.layer
  }
  get ready() {
    return this.waiting
  }
  owns(object: Phaser.GameObjects.GameObject) {
    return this.layer?.exists(object) ?? false
  }

  show(gift: GiftMail, from: ScreenPoint, collect: () => CommandOutcome, done: (mail?: ReadMail) => void): void {
    if (this.layer) return
    const { scene, parts } = this
    const { width, height } = scene.scale
    const x = Math.round(width / 2),
      y = Math.round(height / 2)
    const dim = scene.add.rectangle(0, 0, width, height, 0, 0).setOrigin(0).setScrollFactor(0).setInteractive()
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
      .container(0, 0, [dim, box, title])
      .setDepth(UI_DEPTH + LETTER_DEPTH.paper + 1)
      .setScrollFactor(0)
    this.layer = layer
    const finish = (mail?: ReadMail) => {
      scene.tweens.add({
        targets: layer,
        alpha: 0,
        duration: LETTER_LOOK.motion.outMs,
        onComplete: () => {
          layer.destroy()
          this.layer = undefined
          done(mail)
        },
      })
    }
    scene.tweens.add({ targets: dim, fillAlpha: LETTER_LOOK.motion.dimAlpha, duration: look.riseMs })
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
        layer.list.forEach((child) => {
          if (child !== dim) (child as Phaser.GameObjects.Image).setVisible(false)
        })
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
      dim.once(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, send)
      scene.time.delayedCall(look.countMs + look.holdMs, send)
    }
    dim.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, (pointer: Phaser.Input.Pointer) => {
      if (!this.waiting) return
      this.waiting = false
      scene.tweens.killTweensOf(box)
      if (!box.getBounds().contains(pointer.x, pointer.y)) {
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
    })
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
