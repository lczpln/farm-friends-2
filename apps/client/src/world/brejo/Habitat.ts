import type Phaser from 'phaser'
import { BREJO_NODES, BREJO_DECK, brejoDistance, isBrejoDeck, vec2, type BrejoTide, type Vec2 } from '@ff2/shared'
import { PIECES_ATLAS_KEY } from '../../constants/assets'
import { DEPTH } from '../../constants/depth'
import type { PaintedWater } from '../../world/water/PaintedWater'
import { FloodPass, threshold } from './floodFinish'
import { FloodWave } from './FloodWave'
import { POST_COVER_PX, postSortY } from './post'
import { bendInWind } from '../windBend'
import { GroveBank } from './GroveBank'
import { Frog } from './Frog'
import { depthOfFoot } from '../../world/depth'
import { cell, centre, covered, screen, exitBoard, deckRise, type Place } from './land'
import { aboveLight, clamp, crest, pose, ripple, showRows, sprite, type Image } from './MarshAtlas'

interface Plank {
  image: Image
  dist: number
  post: boolean
}
export interface Gatherable {
  itemId: (typeof BREJO_NODES)[number]['itemId']
  land?: Vec2
  at: Vec2
  image: Image
  y: number
  root?: Image
  wet: boolean
  taken: boolean
}
// Visual offsets within the five shared save points. Picking distances and weather live in BREJO_NODES.
const plantSites = [
  [14.13, 12.2],
  [1.22, 5.72],
  [1.21, 2.04],
  [5.97, 5.88],
  [3.18, 2.89],
] as const
/** The clay is picked from its open side: on its own cell the bush hides the farmer. Within the server's reach of that cell. */
const CLAY_STAND = centre(1.95, 2.25)
const boardNames = ['passarela', 'passarela-2', 'passarela-3'] as const

export class Habitat {
  private readonly flood?: FloodWave
  private readonly grove?: GroveBank
  private readonly frogs: Frog[] = []
  private readonly plants: { image: Image; wave: Image; y: number }[] = []
  private readonly deck: Plank[] = []
  private readonly floats: { image: Image; y: number }[] = []
  private readonly waterline = new FloodPass()
  private readonly crests: Image[] = []
  private readonly eyes: Image[] = []
  private readonly dragonflies: Image[] = []
  readonly nodes: Gatherable[] = []
  constructor(
    private readonly scene: Phaser.Scene,
    private readonly place: Place,
    private readonly water: PaintedWater,
  ) {
    if (place === 'rio') {
      this.frog(screen(8.7, 10.68), -1)
      this.frog(screen(10.83, 9.66), 1)
      return
    }
    this.flood = new FloodWave(scene)
    this.grove = new GroveBank(scene)
    this.buildDeck()
    const boat = cell(10.4, 12.35)
    this.floats.push({ image: this.prop('brejo-canoa', boat), y: boat.y })

    // Lily beds follow the shallows. The clearings at either fishing pier are intentional.
    for (const [u, v, flower, side] of [
      [4.72, 1.25, true, 1],
      [4.8, 10.2, false, 0],
      [7.45, 12.45, false, 1],
      [11.1, 10.45, true, 0],
      [12.1, 15.35, false, 0],
      [11.15, 3.15, false, 0],
      [15.14, 5.7, false, 0],
      [12.4, 11.45, false, 0],
      [5.92, 2.58, false, 0],
      [8.55, 13.9, false, 0],
      [5.1, 14.45, true, 1],
      [3.1, 10.85, false, -1],
      [17.2, 9.65, false, 0],
      [11.8, 6.7, false, 0],
      [9.5, 2.6, true, 1],
      [8.25, 16.3, false, 0],
      [5.45, 11.5, false, 0],
      [12.1, 13.24, true, 0],
    ] as const) {
      const p = cell(u, v)
      const image = sprite(scene, flower ? 'vitoria-flor' : 'vitoria', p, 1.3)
      const wave = sprite(scene, 'onda', p, 1.15).setVisible(false)
      this.plants.push({ image, wave, y: p.y })
      if (side) {
        const small = vec2(p.x + side * 30, p.y + 12)
        this.floats.push({ image: sprite(scene, 'vitoria-menor', small, 1.32), y: small.y })
      }
    }
    for (const [index, side] of [
      [1, 1],
      [2, -1],
      [4, -1],
      [6, -1],
      [8, 1],
      [12, 1],
    ] as const) {
      const { image, y } = this.plants[index]!
      this.frog(vec2(image.x, y - 1), side, Math.max(3, (threshold.y - y) / 16 + 1))
    }
    this.frog(cell(10.92, 8.23), 1, brejoDistance(11, 8))
    this.frog(cell(5.25, 4.65), -1, brejoDistance(5, 5))
    for (let i = 0; i < 4; i++) this.dragonflies.push(sprite(scene, 'libelula', vec2(), 2200))
    for (const [x, y] of [
      [5, 7],
      [11, 5],
      [14, 6],
      [11, 16],
      [13, 13],
      [6, 12],
      [9, 3],
    ] as const) {
      const p = cell(x, y)
      this.eyes.push(sprite(scene, 'olhos', vec2(p.x, p.y - 18), aboveLight))
    }
    BREJO_NODES.forEach((node, i) => this.node(node, plantSites[i]!))
  }

  /** Standing pieces keep their own foot, as in the map layer. */
  private prop(frame: string, p: Vec2) {
    return this.scene.add
      .image(Math.round(p.x), Math.round(p.y), PIECES_ATLAS_KEY, frame)
      .setName(frame)
      .setDepth(depthOfFoot(p.y))
  }

  private node(
    { itemId: frame, u: x, v: y, rain: wet }: (typeof BREJO_NODES)[number],
    [u, v]: readonly [number, number],
  ) {
    const p = cell(u, v)
    const stump = frame === 'larvas'
    const land = stump || frame === 'argila' ? vec2(Math.round(u), Math.round(v)) : undefined
    if (land) p.y -= deckRise
    const root = stump ? this.prop('brejo-raizes', p) : undefined
    const image = this.prop(frame === 'argila' ? 'zona-sitio-argila' : 'brejo-' + frame, p)
    if (frame === 'argila') image.setDepth(DEPTH.flatPieces)
    bendInWind(image)
    this.nodes.push({
      itemId: frame,
      land,
      y: image.y,
      at: frame === 'argila' ? CLAY_STAND : centre(x, y),
      image,
      wet,
      root,
      taken: false,
    })
  }

  private frog(p: Vec2, dir: number, deckDistance = -1) {
    this.frogs.push(new Frog(this.scene, this.water, this.place, p, dir, this.frogs.length, deckDistance))
  }

  private buildDeck() {
    const posts = new Set<string>()
    for (const [v, row] of BREJO_DECK.entries())
      for (let u = 0; u < row.length; u++) {
        if (!isBrejoDeck(u, v) && !exitBoard(u, v)) continue
        const p = cell(u, v)
        const board = boardNames[(u * 5 + v * 7 + u * v) % boardNames.length]!
        const image = sprite(this.scene, board, p, DEPTH.flatPieces + p.y * 0.0001)
        image.y -= deckRise
        image.setOrigin(33 / image.width, 16 / image.height)
        this.deck.push({ image, dist: brejoDistance(u, v), post: false })
        if (exitBoard(u, v)) continue
        for (const [x, y] of [
          [0, 0],
          [1, 0],
          [0, 1],
          [1, 1],
        ] as const) {
          const a = u + x,
            b = v + y
          const count = [
            [a - 1, b],
            [a, b - 1],
            [a, b],
            [a - 1, b - 1],
          ].filter((t) => isBrejoDeck(t[0]!, t[1]!)).length
          const key = a + ',' + b
          // Leave the landing and the two gathering bays clear of posts.
          if ((a === 4 && (b === 4 || b === 6)) || (a === 6 && b === 6) || (a === 15 && b === 13)) continue
          if (posts.has(key) || count === 4 || (count === 2 && (a + b) % 4 !== 0)) continue
          posts.add(key)
          const pos = cell(a - 0.5, b - 0.5)
          const post = sprite(this.scene, 'estaca', pos, depthOfFoot(pos.y))
            .setName('brejo-estaca')
            .setOrigin(9 / 24, 31 / 37)
          this.deck.push({ image: post, dist: brejoDistance(a - 0.5, b - 0.5), post: true })
        }
      }
    for (let i = 0; i < 8; i++)
      this.crests.push(sprite(this.scene, 'espuma', vec2(), DEPTH.waterOutlines).setVisible(false))
  }
  private updateWater(tide: BrejoTide, time: number, foot: Vec2, rescueAge?: number) {
    const front = this.waterline.advance(tide, time, rescueAge)
    if (!this.deck.length) return front
    const moving = this.waterline.crest || tide.phase === 'receding'
    const waterY = this.waterline.y - deckRise
    const cut = this.waterline.cut - deckRise
    this.grove?.update(cut)
    this.flood?.update(time, tide, waterY, this.waterline.crest)
    for (const { image, post } of this.deck) {
      if (post) {
        const occludes = Math.abs(foot.x - image.x) < 17 && image.y > foot.y && image.y < foot.y + 33
        image.setAlpha(occludes ? 0.22 : 1)
        const wasVisible = image.visible
        const sortY = this.waterline.crest ? postSortY(image.y, waterY) : image.y
        if (image.depth !== depthOfFoot(sortY)) image.setDepth(depthOfFoot(sortY))
        if (tide.phase === 'receding') {
          // The same world-space cut as the grass on the bank, with no moving origin.
          showRows(image, cut - image.y + image.displayOriginY, image.height)
        } else {
          if (image.isCropped) image.setCrop()
          image.setVisible(this.waterline.crest ? waterY < image.y + POST_COVER_PX : tide.canEnter)
        }
        if (image.visible !== wasVisible) this.water.recheckBanks()
      } else if (moving) {
        showRows(image, cut - image.y + 16, image.height)
      } else {
        image.setVisible(tide.canEnter)
        if (image.isCropped) image.setCrop()
      }
    }
    // Only place foam over the moving edge of the boardwalk. No screen-wide stripe across land.
    let n = 0
    if (moving)
      for (const { image, dist, post } of this.deck) {
        if (post || Math.abs(front - dist) > 0.56 || n >= this.crests.length) continue
        const foam = this.crests[n++]!
        const offset = 3 * Math.sin(time / 380 + dist)
        crest(foam, image.x + offset, waterY, time + dist * 110)
        foam.setVisible(true).setAlpha(clamp(front / 0.92))
      }
    for (; n < this.crests.length; n++) this.crests[n]!.setVisible(false)
    return front
  }
  update(
    time: number,
    worldTime: number,
    tide: BrejoTide,
    foot: Vec2,
    night: boolean,
    rain: boolean,
    storm: boolean,
    rescueAge?: number,
  ) {
    const front = this.updateWater(tide, worldTime, foot, rescueAge)
    // The same moving waterline takes each object at its own position, independent of the camera.
    const share = (y: number) => clamp((front - Math.max(1.65, (threshold.y - y) / 16) + 1.55) / 2.15)
    const sink = (image: Image, y: number, bob = 0) => {
      const dry = share(y)
      image.y = Math.round(y + bob + Math.min(14, image.height * 0.52) * (1 - dry))
      image.setAlpha(clamp(dry * 1.45))
      showRows(image, 0, image.height * dry)
      return dry
    }
    for (const { image, y } of this.floats) sink(image, y)
    for (const [i, { image, wave, y }] of this.plants.entries()) {
      const dry = sink(image, y, Math.sin(time / 710 + i) * 1.25)
      const phase = (time / 1000 + i * 1.753) % (rain ? 3 : 7)
      ripple(wave, image.x, y + 4, dry === 1 ? phase : 1 - dry)
    }
    for (const frog of this.frogs) frog.update(time, foot, front, tide.dryFraction, rain, storm)
    for (const [i, d] of this.dragonflies.entries()) {
      const p = cell(5 + i * 2, 5 + i * 1.9)
      const remaining = share(p.y)
      d.setVisible(!night && !rain && remaining > 0).setAlpha(remaining)
      if (!d.visible) continue
      const phase = i * 2 + time / 1680
      pose(d, Math.floor(time / 68 + i) % 2 ? 'libelula' : 'libelula-voo').setPosition(
        Math.round(p.x + 75 * Math.sin(phase)),
        Math.round(p.y - 31 - 45 * (1 - remaining) + 33 * Math.cos(i + time / 850)),
      )
      d.setFlipX(Math.cos(phase) < 0)
    }
    for (const { image, y, wet, taken, root, land } of this.nodes) {
      if (
        land &&
        (covered(tide, land.x, land.y) || (rescueAge !== undefined && front <= brejoDistance(land.x, land.y)))
      ) {
        image.setVisible(false)
        root?.setVisible(false)
        continue
      }
      if (land && !root) {
        image.setVisible(!taken)
        continue
      }
      if (root && !taken && (!wet || rain) && image.texture.has('brejo-larvas-1')) {
        const frame = 1 + (Math.floor((time + (wet ? 405 : 0)) / 145) % 6)
        const name = 'brejo-larvas-' + frame
        if (image.frame.name !== name) image.setFrame(name)
      }
      if (root) {
        if (taken || (wet && !rain)) sink(root, y)
        else root.setVisible(false)
      }
      if (taken || (wet && !rain)) image.setVisible(false)
      else sink(image, y)
    }
    for (const [i, eyes] of this.eyes.entries())
      eyes
        .setAlpha(share(eyes.y))
        .setVisible(share(eyes.y) > 0 && night && !storm && Math.sin(time / 670 + i * 1.6) > 0.1)
  }
}
