import { THEFT_CYCLE, type TheftGesture } from '../constants/theft'
import { facingOfTileDelta, isFacing, tileToWorld, vec2, type FarmerView, type Facing, type Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { Geom } from 'phaser'
import type { Room } from '@colyseus/sdk'
import { CHARACTER_CYCLE, type CharacterCycle } from '../constants/character'
import { DEPTH } from '../constants/depth'
import { REMOTE_DELAY_MS } from '../constants/net'
import { HUD_FONT_KEY } from '../constants/entry'
import { CHIP_MUTED, CHIP_SPEAKING } from '../constants/micPictures'
import { CHIP_MIC } from '../constants/voice'
import { NAME_CHIP } from '../constants/worldFeel'
import { FARMER_HEAD_ABOVE_FOOT } from '../constants/character'
import { FigureShadow } from '../entities/FigureShadow'
import { Paperdoll, type DollPoint } from '../entities/Paperdoll'
import { placeWhole } from '../ui/entryText'
import { ensurePixelTexture } from '../ui/kit/pixelTexture'
import type { GroundRise } from '../world/bridgeDeck'
import { depthOfFoot } from '../world/depth'
import type { FigureComings } from './FigureComings'
import { parseLook } from './parseLook'

/**
 * The cycles a figure drawn from the room plays: its doll bakes only those (a fraction of the whole sheet) and frees
 * them when it goes, so a map full of NPCs stays light on a phone (Lucas 2026-12-12).
 */
const REMOTE_FIGURE_CYCLES = [CHARACTER_CYCLE.idle, CHARACTER_CYCLE.walk] as const

/** Samples kept per remote farmer: enough to span the drawing delay at the room's patch rate. */
const MAX_SAMPLES = 8

interface Sample {
  at: number
  x: number
  y: number
}

/** What a name chip says about a player's voice (#662); `off` keeps no room for the microphone. */
export type VoiceMark = 'off' | 'quiet' | 'speaking' | 'muted'

/** What a figure in a room's state carries to be drawn: a player (FarmerView) or a village NPC (NpcView). */
export type FigureView = Pick<FarmerView, 'name' | 'look' | 'x' | 'y' | 'facing'>

/**
 * Someone in the room drawn from its state (another player, a village NPC): where they were REMOTE_DELAY_MS ago,
 * moving smoothly between updates, with their name on a chip.
 */
export class RemoteFigure {
  private readonly samples: Sample[] = []
  private readonly doll: Paperdoll
  private readonly shadow: FigureShadow
  readonly name: Phaser.GameObjects.BitmapText
  private readonly chip: Phaser.GameObjects.Rectangle
  private readonly world = vec2()
  /** Where the figure is drawn standing (tiles). */
  private readonly tile = vec2()
  private facing: Facing = 'down'
  private ridingFacing?: Facing
  private destroyed = false
  /** The chip is on (an arriving player's shows once they stand there) and not quieted by the scene. */
  private named = true
  private quiet = false
  /** The microphone on the chip, made when voice first turns on. */
  private mic: Phaser.GameObjects.Image | undefined
  private voiceMark: VoiceMark = 'off'
  /** The chip mutes on a tap: only of who has spoken here or is muted, so a silent name never hides what is behind it. */
  private takesTaps = false

  constructor(
    private readonly scene: Phaser.Scene,
    view: FigureView,
    now: number,
    private pose?: CharacterCycle,
    extraCycle = pose,
    farmGuest = false,
  ) {
    this.doll = new Paperdoll(
      scene,
      parseLook(view.look),
      farmGuest
        ? [
            ...REMOTE_FIGURE_CYCLES,
            ...Object.values(THEFT_CYCLE),
            CHARACTER_CYCLE.sit,
            CHARACTER_CYCLE.climb,
            CHARACTER_CYCLE.hammock,
            CHARACTER_CYCLE.swing,
            CHARACTER_CYCLE.talk,
          ]
        : extraCycle
          ? [...REMOTE_FIGURE_CYCLES, extraCycle]
          : REMOTE_FIGURE_CYCLES,
    )
    this.shadow = new FigureShadow(scene, this.doll.sprite)
    this.name = scene.add.bitmapText(0, 0, HUD_FONT_KEY, view.name).setOrigin(0.5, 1).setDepth(DEPTH.names)
    this.chip = scene.add
      .rectangle(0, 0, this.name.width + NAME_CHIP.padX * 2, this.name.height + NAME_CHIP.padY * 2, NAME_CHIP.colour)
      .setAlpha(NAME_CHIP.alpha)
      .setOrigin(0.5, 1)
      .setDepth(DEPTH.names - 1)
    this.take(view, now)
  }

  /** Records the room's latest position when it moved. */
  take(view: FigureView, now: number): void {
    const last = this.samples[this.samples.length - 1]
    if (isFacing(view.facing)) this.facing = view.facing
    if (last && last.x === view.x && last.y === view.y) return
    this.samples.push({ at: now, x: view.x, y: view.y })
    if (this.samples.length > MAX_SAMPLES) this.samples.shift()
  }

  draw(
    now: number,
    moving: boolean,
    abovePreview = false,
    gesture?: CharacterCycle | TheftGesture,
    interior?: { scale: number; depth: number },
    groundRise?: GroundRise,
  ): void {
    const at = now - REMOTE_DELAY_MS
    const samples = this.samples
    let x = samples[samples.length - 1]!.x
    let y = samples[samples.length - 1]!.y
    for (let i = samples.length - 1; i > 0; i--) {
      const before = samples[i - 1]!
      const after = samples[i]!
      if (before.at <= at && at <= after.at) {
        const share = (at - before.at) / Math.max(1, after.at - before.at)
        x = before.x + (after.x - before.x) * share
        y = before.y + (after.y - before.y) * share
        break
      }
    }
    if (samples.length > 0 && at < samples[0]!.at) {
      x = samples[0]!.x
      y = samples[0]!.y
    }
    this.tile.x = x
    this.tile.y = y
    tileToWorld(x, y, this.world)
    if (typeof gesture === 'object') {
      this.doll.pose(gesture.cycle, facingOfTileDelta(gesture.x - x, gesture.y - y, this.facing), gesture.frame)
    } else {
      this.doll.play(
        gesture ?? this.pose ?? (moving ? CHARACTER_CYCLE.walk : CHARACTER_CYCLE.idle),
        this.ridingFacing ?? this.facing,
      )
    }
    const sprite = this.doll.sprite
    const floorY = this.world.y
    if (interior) {
      this.world.x *= interior.scale
      this.world.y *= interior.scale
      sprite.setScale(interior.scale)
    }
    const footY = this.world.y - (interior ? 0 : Math.round(groundRise?.(x, y) ?? 0))
    sprite.setPosition(this.world.x, footY)
    const depth = interior
      ? interior.depth + floorY
      : (abovePreview ? DEPTH.farmerGhost : 0) + depthOfFoot(this.world.y)
    if (sprite.depth !== depth) sprite.setDepth(depth)
    this.shadow.follow()
    this.placeName(this.world.x, footY)
  }

  decorate(pose: CharacterCycle | undefined, at?: { x: number; y: number; depth: number }) {
    this.pose = pose
    // A change of pose can arrive between walk samples. The last step need not face the seat.
    this.ridingFacing = pose ? (pose === CHARACTER_CYCLE.hammock ? 'right' : 'down') : undefined
    if (at) {
      this.doll.sprite.setPosition(at.x, at.y).setDepth(at.depth)
      this.shadow.follow()
      this.placeName(at.x, at.y)
    }
  }
  /** The chip over the head, the name moved right of the microphone's place while voice is on. */
  private placeName(footX: number, footY: number): void {
    const bottom = footY - FARMER_HEAD_ABOVE_FOOT
    placeWhole(this.name, footX + this.micRoom / 2, bottom)
    placeWhole(this.chip, footX, bottom + NAME_CHIP.padY)
    this.placeMic()
  }

  private placeMic(): void {
    if (!this.mic) return
    const left = this.chip.x - this.chip.width / 2 + NAME_CHIP.padX
    this.mic.setPosition(Math.round(left), Math.round(this.chip.y - (this.chip.height + this.mic.height) / 2))
  }

  /** The width kept free on the chip for the microphone. */
  private get micRoom(): number {
    return this.voiceMark === 'off' ? 0 : CHIP_MIC.width + CHIP_MIC.gap
  }

  /**
   * Shows on the name chip whether this player speaks or is muted. While voice is on the chip keeps the microphone's
   * place, so nothing jumps as they speak; it takes taps from the first time they speak.
   */
  setVoiceMark(mark: VoiceMark, onTap: () => void): void {
    if (mark === this.voiceMark) return
    const roomChanged = (mark === 'off') !== (this.voiceMark === 'off')
    this.voiceMark = mark
    if (roomChanged) this.chip.setSize(this.name.width + NAME_CHIP.padX * 2 + this.micRoom, this.chip.height)
    if (mark === 'off') this.ignoreTaps()
    else if (mark !== 'quiet' && !this.takesTaps) this.takeTaps(onTap)
    if (!this.mic) {
      ensurePixelTexture(this.scene, CHIP_SPEAKING)
      ensurePixelTexture(this.scene, CHIP_MUTED)
      this.mic = this.scene.add.image(0, 0, CHIP_SPEAKING.key).setOrigin(0).setDepth(DEPTH.names)
    }
    this.mic.setTexture(mark === 'muted' ? CHIP_MUTED.key : CHIP_SPEAKING.key)
    this.placeMic()
    this.applyName()
  }

  /** What the chip says about this player's voice. */
  get voice(): VoiceMark {
    return this.voiceMark
  }

  private ignoreTaps(): void {
    this.takesTaps = false
    this.chip.off('pointerup').disableInteractive()
  }

  private takeTaps(onTap: () => void): void {
    this.takesTaps = true
    const pad = CHIP_MIC.touchPad
    this.chip
      .setInteractive(
        new Geom.Rectangle(-pad, -pad, this.chip.width + pad * 2, this.chip.height + pad * 2),
        (area: Phaser.Geom.Rectangle, x: number, y: number) => Geom.Rectangle.Contains(area, x, y),
      )
      .on('pointerup', (pointer: Phaser.Input.Pointer) => {
        if (pointer.getDistance() < CHIP_MIC.dragPx) onTap()
      })
  }

  /** Whether a game object is this figure's name chip while it takes taps. */
  ownsName(gameObject: Phaser.GameObjects.GameObject): boolean {
    return this.takesTaps && gameObject === this.chip
  }

  strike() {
    this.doll.playOnce(CHARACTER_CYCLE.hammer, this.facing)
  }
  work(active: boolean) {
    this.pose = active ? CHARACTER_CYCLE.hammer : undefined
  }
  lantern(look: FigureView) {
    this.doll.setLook(parseLook(look.look))
  }

  destroy(): void {
    this.destroyed = true
    this.doll.sprite.destroy()
    this.shadow.destroy()
    this.name.destroy()
    this.chip.destroy()
    this.mic?.destroy()
  }

  /** Freed (a tween still running on it must leave it alone). */
  get gone(): boolean {
    return this.destroyed
  }

  /** Where the figure was last drawn standing (tiles). */
  get ground(): Readonly<Vec2> {
    return this.tile
  }

  /** Grows or shrinks the figure from its feet (arriving, leaving); its shadow follows. */
  scaleTo(scale: number): void {
    this.doll.sprite.setScale(scale)
    this.shadow.scaleFoot(scale)
    this.shadow.follow()
  }

  /** Where the farmer stands (world px). */
  get foot(): { x: number; y: number } {
    return this.doll.sprite
  }

  /** Where a point of the frame on show is (world px), e.g. a carried lantern's flame; undefined without one. */
  pointOf(name: string): DollPoint | undefined {
    return this.doll.pointOf(name)
  }

  /** Leaves the name chip off (a village NPC wears its own paper tag). */
  hideName(): void {
    this.showName(false)
  }

  /** Shows or hides the name chip (an arriving player's shows once they stand there). */
  showName(visible = true): void {
    this.named = visible
    this.applyName()
  }

  /** Hides the chip for a while without forgetting whether it shows (a crowd round one rock, #183). */
  quietName(quiet: boolean): void {
    if (quiet === this.quiet) return
    this.quiet = quiet
    this.applyName()
  }

  private applyName(): void {
    const visible = this.named && !this.quiet
    this.name.setVisible(visible)
    this.chip.setVisible(visible)
    this.mic?.setVisible(visible && (this.voiceMark === 'speaking' || this.voiceMark === 'muted'))
  }

  /** Settles once the look is baked onto the sprite (its frame size is then real). */
  get ready(): Promise<void> {
    return this.doll.ready
  }

  /** The drawn figure (taps hit it). */
  get sprite(): Phaser.GameObjects.Sprite {
    return this.doll.sprite
  }

  /** The next draw places the chip back at its usual height when the obstacle goes away. */
  liftNameOver(bounds: Phaser.Geom.Rectangle): void {
    const chip = this.nameBounds()
    if (chip.right < bounds.left || chip.left > bounds.right || chip.bottom < bounds.top || chip.top > bounds.bottom)
      return
    const lift = chip.bottom - bounds.top
    this.name.y -= lift
    this.chip.y -= lift
    this.placeMic()
  }

  /** Where the name chip is (world px). */
  nameBounds(): Phaser.Geom.Rectangle {
    return this.chip.getBounds()
  }
}

/**
 * Everyone else in the farm room (owner or visitors), read from the room's state each frame. The local player is
 * drawn by its own Player, never from the room (it moves at once).
 */
export class RemoteFarmers {
  private readonly farmers = new Map<string, RemoteFigure>()
  /** Who each drawn seat is, to know a player who came back on a new one. */
  private readonly players = new Map<string, string>()
  private readonly present = new Set<string>()
  /** Set once the room's first state is drawn: who stood there then just stands, later ones come and go with a feel. */
  private seeded = false
  /** How high the ground they walk on is drawn (the bridge's deck, #275). */
  groundRise: GroundRise | undefined

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly room: Room,
    /** How players come and go while the map is on screen; without it they appear and vanish at once. */
    private readonly comings?: FigureComings,
    private readonly onFarm = false,
    private readonly theftOf?: (id: string) => TheftGesture | undefined,
  ) {}

  update(now = performance.now(), abovePreview = false, interior?: { scale: number; depth: number }): void {
    const farmers = (this.room.state as { farmers?: Map<string, FarmerView> }).farmers
    if (!farmers) return
    const localArea = farmers.get(this.room.sessionId)?.area
    this.present.clear()
    farmers.forEach((view, sessionId) => {
      if (sessionId === this.room.sessionId || view.area !== localArea) return
      this.present.add(sessionId)
      let farmer = this.farmers.get(sessionId) ?? this.cameBack(sessionId, view.playerId, farmers)
      if (!farmer) {
        farmer = new RemoteFigure(this.scene, view, now, undefined, undefined, this.onFarm)
        this.farmers.set(sessionId, farmer)
        this.players.set(sessionId, view.playerId)
        if (this.seeded) this.comings?.arrive(farmer)
      } else farmer.take(view, now)
      const gesture = view.moving ? undefined : this.theftOf?.(sessionId)
      farmer.draw(now, view.moving, abovePreview, gesture, interior, this.groundRise)
    })
    for (const [sessionId, farmer] of this.farmers) {
      if (this.present.has(sessionId)) continue
      this.farmers.delete(sessionId)
      this.players.delete(sessionId)
      if (this.comings) this.comings.leave(farmer, () => farmer.destroy())
      else farmer.destroy()
    }
    this.seeded = true
  }

  /** A player back on a new seat is still the same figure: it neither leaves nor arrives. */
  private cameBack(sessionId: string, playerId: string, now: Map<string, FarmerView>): RemoteFigure | undefined {
    for (const [oldId, farmer] of this.farmers) {
      if (this.players.get(oldId) !== playerId || now.has(oldId)) continue
      this.farmers.delete(oldId)
      this.players.delete(oldId)
      this.farmers.set(sessionId, farmer)
      this.players.set(sessionId, playerId)
      return farmer
    }
    return undefined
  }

  moving(id: string) {
    return (this.room.state as { farmers?: Map<string, FarmerView> }).farmers?.get(id)?.moving
  }
  figureOf(id: string) {
    return this.farmers.get(id)
  }

  /** Everyone drawn, by their seat. */
  get figures(): ReadonlyMap<string, RemoteFigure> {
    return this.farmers
  }

  get count(): number {
    return this.farmers.size
  }

  /** Keep the bar clear even when a bystander's name reaches over the plot. */
  liftNames(bounds: Phaser.Geom.Rectangle, id: string): number | undefined {
    for (const farmer of this.farmers.values()) farmer.liftNameOver(bounds)
    return this.farmers.get(id)?.nameBounds().top
  }

  /** Where the other players' name chips are (world px): place labels hide under them. */
  nameBounds(): Phaser.Geom.Rectangle[] {
    return [...this.farmers.values()].map((farmer) => farmer.nameBounds())
  }

  /** Quiets the name chips of the players standing within `tiles` of `at` (tiles); null brings every chip back. */
  quietNamesNear(at: Readonly<Vec2> | null, tiles: number): void {
    for (const farmer of this.farmers.values()) {
      const near = at !== null && Math.hypot(farmer.ground.x - at.x, farmer.ground.y - at.y) <= tiles
      farmer.quietName(near)
    }
  }

  /** Where one other player stands (world px), by their seat; undefined when not drawn. */
  footOf(sessionId: string): { x: number; y: number } | undefined {
    return this.farmers.get(sessionId)?.foot
  }

  /** Where the other players stand (world px): grass bends under their feet too. */
  appendFeet(feet: Vec2[]): void {
    for (const farmer of this.farmers.values()) feet.push(farmer.foot)
  }

  /** The names of the players drawn (scripted checks). */
  get names(): string[] {
    return [...this.farmers.values()].map((farmer) => farmer.name.text)
  }
}
