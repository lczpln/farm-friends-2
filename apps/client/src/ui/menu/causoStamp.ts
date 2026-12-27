import type Phaser from 'phaser'
import type { CausoId } from '@ff2/shared'
import { CAUSO_ALBUM as ALBUM, CAUSO_PAPER, CAUSO_STAMPS, DANCE_TRACKS } from '../../constants/causoAlbum'
import { ENTRY_SCENE } from '../../constants/entryArt'
import { SIGNATURE_FONT_KEY } from '../../constants/entry'
import { SKETCH } from '../../constants/rainSketch'
import { addIcon } from '../icons'
import { prefersReducedMotion } from '../kit/feel'
import { centreInkOn } from '../textInk'

type Group = Phaser.GameObjects.Container

/** Keep all the paper edges and stitching in one drawing instead of a game object per stitch. */
function paper(parent: Group, w: number, h: number, tilt: number): Group {
  const group = parent.scene.add.container(0, 0).setAngle(tilt)
  parent.add(group)
  const edge = group.scene.add.graphics()
  group.add(edge)
  const { layers, thread, inset, pitch } = CAUSO_PAPER
  for (const [fill, x, y, d, a] of layers) {
    const left = x - w / 2 + d,
      top = y - h / 2 + d
    const width = w - 2 * d,
      height = h - 2 * d
    edge
      .fillStyle(fill, a)
      .fillRect(left + 3, top, width - 6, height)
      .fillRect(left, top + 3, width, height - 6)
      .fillRect(left + 1, top + 1, width - 2, height - 2)
  }
  const left = -w / 2 + inset,
    top = -h / 2 + inset
  edge.fillStyle(thread, 0.7)
  for (let x = left + 4; x < -left - 5; x += pitch) edge.fillRect(x, top, 4, 1).fillRect(x, -top - 1, 4, 1)
  for (let y = top + 3; y < -top - 4; y += pitch) edge.fillRect(left, y, 1, 4).fillRect(-left - 1, y, 1, 4)
  return group
}

function icon(parent: Group, id: string, x: number, y: number, size: number, angle = 0) {
  const image = addIcon(parent.scene, x, y, id).setDisplaySize(size, size).setAngle(angle)
  parent.add(image)
  return image
}

/** Replacing a page also stops its glints and drops. */
function animate(target: Phaser.GameObjects.Image, config: Omit<Phaser.Types.Tweens.TweenBuilderConfig, 'targets'>) {
  const { tweens } = target.scene
  tweens.add({ ...config, targets: target })
  target.once('destroy', () => tweens.killTweensOf(target))
}

function star(parent: Group, x: number, y: number, size: number, delay = 0) {
  const image = icon(parent, ALBUM.star, x, y, size, -8)
  if (!prefersReducedMotion())
    animate(image, { alpha: { from: 0.42, to: 1 }, duration: ALBUM.starMs, yoyo: true, repeat: -1, delay })
}

/** Only the signed sketch combines several pictures: keep the signature clear of the planet on the large page. */
function signedSketch(parent: Group, large: boolean) {
  const { icons, wet, signature } = SKETCH
  if (large) {
    icon(parent, icons.moon, -39, 16, 74).setTint(wet)
    icon(parent, 'muda-arvore', -45, -24, 44, -7)
    icon(parent, icons.cloud, 19, -43, 56)
    for (const [x, y] of [
      [3, -17],
      [16, -9],
      [30, -16],
    ] as const) {
      const drop = icon(parent, icons.drop, x, y, 15)
      if (!prefersReducedMotion())
        animate(drop, {
          y: { from: y - 5, to: y + 3 },
          duration: ALBUM.dropMs,
          delay: 24 * x,
          repeat: -1,
          yoyo: true,
          ease: 'Sine.easeInOut',
        })
    }
    icon(parent, icons.hand, 86, 20, 35, 8)
  } else {
    icon(parent, icons.moon, -3, 4, 37).setTint(wet)
    icon(parent, icons.cloud, -7, -19, 24)
    icon(parent, icons.drop, -2, -9, 12).setFlipY(true)
    icon(parent, 'muda-arvore', -8, -4, 21)
    icon(parent, icons.hand, 18, 16, 17, 8)
    star(parent, 18, -13, 10)
  }
  const name = parent.scene.add
    .bitmapText(0, 0, SIGNATURE_FONT_KEY, signature)
    .setScale(large ? 1.22 : 0.72)
    .setAngle(-8)
  centreInkOn(name, large ? 34 : -3, large ? 31 : 19)
  parent.add(name)
}

function tracks(parent: Group) {
  DANCE_TRACKS.forEach(([x, y, angle], i) => {
    const boot = i < DANCE_TRACKS.length / 2
    const mark = icon(parent, boot ? 'pegada-botina' : 'pegada-lobo', x, y, boot ? 24 : 26, angle).setAlpha(0.72)
    if (!prefersReducedMotion())
      animate(mark.setAlpha(0), { alpha: 0.72, delay: 100 + i * ALBUM.stepMs, duration: 128 })
  })
}

/** A small print in the index or its illustrated scene on the open page. */
export function drawCausoStamp(parent: Group, id: CausoId, row?: number, fresh = false): void {
  const large = row === undefined
  const mount = large ? parent : paper(parent, 60, 60, row % 2 ? 4 : -4)
  if (large) {
    paper(parent, 268, 146, -2)
    if (id === 'lobo') tracks(parent)
    else {
      star(parent, -98, 22, 18, 100)
      star(parent, -74, -42, 12, 300)
      star(parent, 86, -19, 21, 450)
      star(parent, id === 'bilu' ? 98 : 73, 36, 14, 900)
    }
  }
  if (id === 'bilu') {
    const group = parent.scene.add.container(0, 0).setScale(0.85)
    mount.add(group)
    return signedSketch(group, large)
  }
  const { icon: stamp, tilt, ink } = CAUSO_STAMPS[id]
  if (id === 'sino') {
    const water = parent.scene.add.graphics()
    mount.add(water)
    const scale = large ? 2 : 1
    for (let i = 0; i < 3; i++) {
      const half = (20 - i * 5) * scale
      water.fillStyle(0x486e86, 0.86 - i * 0.18).fillRect(-half, (13 + i * 4) * scale, half * 2, scale * 2)
    }
    icon(mount, stamp, 0, -5 * scale, 40 * scale, tilt)
    return
  }
  if (id === 'cao')
    mount.add(
      parent.scene.add
        .image(0, 0, ENTRY_SCENE.button)
        .setDisplaySize(large ? 156 : 54, large ? 78 : 28)
        .setAngle(tilt),
    )
  const size = id === 'cao' ? (large ? 62 : 23) : large ? 119 : 55
  const image = icon(mount, stamp, 0, 0, size, tilt)
  if (ink !== undefined) image.setTint(ink)
  if (large && !prefersReducedMotion()) {
    const size = image.scaleX
    image.setScale(size * 0.77)
    if (fresh) image.setAlpha(0)
    animate(image, {
      delay: fresh ? (id === 'lobo' ? 1000 : 210) : 0,
      alpha: 1,
      scale: size,
      ease: 'Back.easeOut',
      duration: ALBUM.stampMs,
    })
  }
}
