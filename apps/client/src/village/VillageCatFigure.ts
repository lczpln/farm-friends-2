import { tileToWorld, vec2, type Vec2, type VillageCatView } from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import type Phaser from 'phaser'
import { SOUND } from '../constants/audio'
import { DEPTH } from '../constants/depth'
import { REMOTE_DELAY_MS } from '../constants/net'
import { LABEL_FONT_KEY, PAPER_PANEL_CORNER, PAPER_PANEL_KEY } from '../constants/ui'
import { addSheetAnimations, type AsepriteSheet } from '../entities/asepriteSheet'
import { CharacterSheets } from '../entities/characterSheets'
import { FigureShadow } from '../entities/FigureShadow'
import { depthAmong } from '../world/StandingPieces'

const CAT_KEY = 'personagem_gato'
const AUDIBLE_TILES = 8

/** The room owns the animation, stops and sounds. Joining mid-visit never replays an old meow. */
export class VillageCatFigure {
  readonly sprite: Phaser.GameObjects.Sprite
  private readonly shadow: FigureShadow
  private readonly paper: Phaser.GameObjects.NineSlice
  private readonly text: Phaser.GameObjects.BitmapText
  private readonly target = vec2()
  private meows?: number
  private sneezing = false
  private pivot?: Vec2

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly room: Room,
    private readonly play: (id: string) => void,
  ) {
    this.sprite = scene.add.sprite(0, 0, '__DEFAULT').setVisible(false)
    this.shadow = new FigureShadow(scene, this.sprite)
    this.shadow.follow()
    const c = PAPER_PANEL_CORNER
    this.paper = scene.add
      .nineslice(0, 0, PAPER_PANEL_KEY, undefined, c * 2, c * 2, c, c, c, c)
      .setOrigin(0.5, 1)
      .setDepth(DEPTH.names + 2)
      .setVisible(false)
    this.text = scene.add
      .bitmapText(0, 0, LABEL_FONT_KEY, '')
      .setOrigin(0.5, 1)
      .setMaxWidth(205)
      .setCenterAlign()
      .setDepth(DEPTH.names + 3)
      .setVisible(false)
    void this.load()
  }

  get view(): VillageCatView | undefined {
    return (this.room.state as { cat?: VillageCatView }).cat
  }

  private async load(): Promise<void> {
    const release = await CharacterSheets.of(this.scene)
      .acquire(this.scene, [CAT_KEY])
      .catch(() => undefined)
    if (!release) return
    if (!this.sprite.active) return release()
    this.sprite.once('destroy', release)
    const sheet = this.scene.cache.json.get(CAT_KEY) as AsepriteSheet
    addSheetAnimations(this.sprite, CAT_KEY, sheet)
    this.pivot = sheet.meta.pivot
  }

  update(deltaMs: number, player: Vec2): void {
    const cat = this.view
    if (!cat) return
    if (Math.hypot(cat.x - player.x, cat.y - player.y) <= AUDIBLE_TILES) {
      if (this.meows !== undefined && this.meows !== cat.meows) this.play(SOUND.cat)
      if (cat.sneezing && !this.sneezing) this.play(SOUND.sneeze)
    }
    this.meows = cat.meows
    this.sneezing = cat.sneezing
    if (!cat.line) {
      this.text.setVisible(false)
      this.paper.setVisible(false)
    }
    if (!this.pivot) return
    const sprite = this.sprite
    const direction = cat.facing.includes('left') ? 'left' : cat.facing.includes('right') ? 'right' : cat.facing
    sprite.play(cat.pose + '-' + direction, true)
    sprite.setOrigin(this.pivot.x / sprite.width, this.pivot.y / sprite.height)
    const to = tileToWorld(cat.x, cat.y, this.target)
    const share = sprite.visible ? Math.min(1, deltaMs / REMOTE_DELAY_MS) : 1
    sprite
      .setPosition(sprite.x + (to.x - sprite.x) * share, sprite.y + (to.y - sprite.y) * share)
      .setDepth(depthAmong(sprite.scene, sprite))
      .setVisible(true)
    this.shadow.follow()
  }

  /** Ambient speech above her head, leaving the player's conversation and shop controls alone. */
  showLine(x: number, y: number, busy: boolean): boolean {
    const line = this.view?.line
    const visible = !!line && !busy
    this.text.setVisible(visible)
    this.paper.setVisible(visible)
    if (!visible) return false
    const bounds = this.scene.cameras.main.worldView
    if (x < bounds.left || x > bounds.right) {
      this.paper.setVisible(false)
      this.text.setVisible(false)
      return false
    }
    if (this.text.text !== line) {
      this.text.setText(line)
      this.paper.setSize(this.text.width + 14, this.text.height + 10)
    }
    const { left, right } = bounds
    const margin = this.paper.width / 2 + 4
    const center = Math.round(Math.max(left + margin, Math.min(right - margin, x)))
    this.paper.setPosition(center, Math.round(y))
    this.text.setPosition(center, Math.round(y) - 5)
    return true
  }
}
