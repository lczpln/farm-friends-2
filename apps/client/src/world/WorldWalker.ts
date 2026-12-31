import { findPath, findPathBeside, tileToWorld, vec2, type CollisionGrid, type UsePlace, type Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { WALK_TARGET_KEY } from '../constants/assets'
import { CAMERA_RECENTRE_MS, ROAD_END_DOWN_VIEW } from '../constants/camera'
import { DEPTH } from '../constants/depth'
import type { Player } from '../entities/Player'
import type { KeyboardDirection } from '../input/KeyboardDirection'
import { tapsOnly } from '../input/tapsOnly'
import { keepScreensFixed } from '../view/keepScreensFixed'
import { clampZoom, farZoomAt, pivotShift } from '../view/worldZoom'
import { prefersReducedMotion } from '../ui/kit/feel'
import { PixelCamera, type ViewStretch } from '../view/PixelCamera'

export function createWalkTarget(scene: Phaser.Scene, depth: number = DEPTH.groundMarkers) {
  return scene.add.image(0, 0, WALK_TARGET_KEY).setDepth(depth).setVisible(false)
}

export function showWalkTarget(image: Phaser.GameObjects.Image, destination: Vec2, scale = 1, lift = 0) {
  const at = tileToWorld(destination.x, destination.y, vec2())
  image.setPosition(at.x * scale, (at.y - lift) * scale).setVisible(true)
}

/** Something to walk up to and use, and how its marker shows meanwhile. */
export interface WalkPlace extends UsePlace {
  /** A cell of ground (a plant): the marker frames that cell, not the spot at its edge where the farmer stops. */
  isCell?: boolean
}

const preferences = new WeakMap<Phaser.Game, number>()

/**
 * Moves the player on a map, the same way in every scene: walk orders along a path around obstacles (with the
 * target marker), keyboard walking, an action run on arrival, and the camera following the player again whenever
 * they walk (a pan stops it). The camera stays on whole art pixels (`PixelCamera`).
 */
export class WorldWalker {
  private readonly walkTarget: Phaser.GameObjects.Image
  private readonly view: PixelCamera
  private onArrival: (() => void) | undefined
  private readonly keyDirection = vec2()
  private room: ViewStretch | undefined

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly player: Player,
    private collision: CollisionGrid,
    private readonly keyboard: KeyboardDirection | undefined,
    /** Called when the keyboard takes over (a scene drops queued work then). */
    private readonly onManualMove: () => void = () => {},
  ) {
    keepScreensFixed(scene)
    tapsOnly(scene)
    this.applyZoom()
    this.view = new PixelCamera(scene.cameras.main)
    this.walkTarget = createWalkTarget(scene)
  }

  setAreaScale(scale: number) {
    this.player.areaScale = scale
    this.player.sprite.setScale(scale)
    this.walkTarget.setScale(scale)
    this.applyZoom()
  }

  /** The farthest the view may go from the map on show. */
  get farZoom(): number {
    return farZoomAt(this.player.areaScale)
  }

  /** The zoom they chose, as far as the map on show allows; the choice itself is kept for the next one. */
  private applyZoom(): void {
    this.scene.cameras.main.setZoom(clampZoom(preferences.get(this.scene.game) ?? 1, this.farZoom))
  }

  changeArea(grid: CollisionGrid, depth: number) {
    this.cancelArrival()
    this.walkTarget.setVisible(false).setDepth(depth)
    this.setCollision(grid)
  }
  /** An evolving walkable area (a rising tide) preserves any path still on dry ground. */
  setCollision(grid: CollisionGrid) {
    this.collision = grid
    this.player.setCollision(grid)
  }

  /** What blocks a step of who walks here now. */
  get ground(): CollisionGrid {
    return this.collision
  }

  /** Walks the player to a ground point (tiles) along a path; false when there is no way there. */
  walkTo(u: number, v: number, onArrival?: () => void, viewFollows = true): boolean {
    return this.walkAlong(findPath(this.collision, this.player.position, vec2(u, v)), onArrival, viewFollows)
  }

  /**
   * Walks the player to use something: to the nearest free place beside it, on whichever side they are, or not at all
   * when already beside it; there they face it and `use` runs. False when nowhere in reach of it can be walked to.
   * `viewFollows` false leaves the view where it is: the player is looking at something else.
   */
  walkBeside(place: WalkPlace, use: () => void, viewFollows = true): boolean {
    this.cancelArrival()
    const path = findPathBeside(this.collision, this.player.position, place)
    if (!path) return false
    const arrive = () => {
      this.player.face(place.position.x, place.position.y)
      use()
    }
    if (path.length > 0) return this.walkAlong(path, arrive, viewFollows, place.isCell ? place.position : undefined)
    this.player.stopPath()
    if (viewFollows) this.follow()
    arrive()
    return true
  }

  /** The way to a ground point (tiles), or to something as `walkBeside` goes to it; empty when there is none to go. */
  wayTo(to: Vec2 | UsePlace): readonly Vec2[] {
    const from = this.player.position
    return 'position' in to ? (findPathBeside(this.collision, from, to) ?? []) : findPath(this.collision, from, to)
  }

  /** `marked` is where the marker shows, when not at the end of the way. */
  private walkAlong(path: readonly Vec2[], onArrival?: () => void, viewFollows = true, marked?: Vec2): boolean {
    this.onArrival = path.length > 0 ? onArrival : undefined
    if (path.length === 0) return false
    this.player.walkPath(path)
    if (viewFollows) this.follow()
    const destination = marked ?? path[path.length - 1]!
    showWalkTarget(
      this.walkTarget,
      destination,
      this.player.areaScale,
      this.player.groundRise?.(destination.x, destination.y),
    )
    return true
  }

  /** The server put the farmer back: the walk ends there, and what waited for its end never runs from afar. */
  putBack(at: Vec2): void {
    this.cancelArrival()
    this.player.placeAt(at.x, at.y)
  }

  /** Stops the walk; what it returns goes on with it from wherever they stand by then, to do what waited for its end. */
  breakOff(): () => void {
    const to = this.player.pathDestination
    const { onArrival } = this
    this.halt()
    return () => {
      if (to) this.walkTo(to.x, to.y, onArrival, false)
    }
  }

  /** Drops the action waiting for the end of the walk. */
  cancelArrival(): void {
    this.onArrival = undefined
  }

  /** On the way to something that waits for the end of the walk. */
  get isOnErrand(): boolean {
    return this.onArrival !== undefined
  }

  /** The player stops where they are, and what waited for the end of the walk is dropped with its marker. */
  halt(): void {
    this.cancelArrival()
    this.player.stopPath()
    this.walkTarget.setVisible(false)
  }

  /**
   * One frame: keyboard or path walking, the arrival action once the path is done, then the camera. `paused`
   * freezes both keyboard and path walking (the world cannot be played now, e.g. the connection is down).
   */
  update(deltaMs: number, paused = false): void {
    if (paused) {
      this.player.update(deltaMs, 0, 0, true)
      this.view.update(deltaMs)
      return
    }
    if (this.keyboard) this.keyboard.read(this.keyDirection)
    if (this.keyDirection.x !== 0 || this.keyDirection.y !== 0) {
      this.follow()
      this.onArrival = undefined
      this.onManualMove()
    }
    this.player.update(deltaMs, this.keyDirection.x, this.keyDirection.y)
    if (!this.player.isWalkingPath) {
      if (this.walkTarget.visible) this.walkTarget.setVisible(false)
      if (this.onArrival) {
        const arrived = this.onArrival
        this.onArrival = undefined
        arrived()
      }
    }
    this.view.update(deltaMs)
  }

  /** On arriving: the camera starts framed on the player (no slide from the map's corner), then follows. */
  snapCamera(): void {
    this.view.follow(this.player.sprite)
  }

  /** The camera follows the player again after a pan, as soon as the player walks. */
  follow(): void {
    if (!this.view.following) this.view.follow(this.player.sprite)
  }

  /** Whether the view goes after the player or a point it was sent to; false once dragged. */
  get viewFollows(): boolean {
    return this.view.following
  }

  /** Whether the view is still gliding to where it was sent. */
  get viewGlides(): boolean {
    return this.view.gliding
  }

  /** The view glides back to the player (a tap on the farmer's pin) and follows them again. */
  recentre(): void {
    this.view.glideTo(this.player.sprite, CAMERA_RECENTRE_MS)
  }

  /** The view glides to a world point and stays there (a trade framing its NPC) until a walk or a recentre. */
  lookAt(x: number, y: number, ms = CAMERA_RECENTRE_MS): void {
    this.view.glideTo({ x, y }, ms)
  }

  /** The view is on a world point at once (behind a dark screen), and stays there until a recentre. */
  cutTo(x: number, y: number): void {
    this.view.follow({ x, y })
  }

  /** The view comes close to a world point, for a small scene worth seeing well, until `stepBack`. */
  closeUp(at: Vec2, zoom: number, ms: number): void {
    const camera = this.scene.cameras.main
    this.view.frameRoom(undefined)
    if (prefersReducedMotion()) {
      camera.setZoom(zoom)
      return this.cutTo(at.x, at.y)
    }
    this.view.glideTo(at, ms)
    this.scene.tweens.add({ targets: camera, zoom, duration: ms, ease: 'Cubic.easeInOut' })
  }

  /** Back on the player from as far as they had chosen, at once (behind a dark screen). */
  stepBack(): void {
    this.view.frameRoom(this.room)
    this.applyZoom()
    this.snapCamera()
  }

  /** The view glides to where a road leaves the map (a tap on its pin), with the road in sight above its end. */
  lookAtRoadEnd(end: Vec2): void {
    this.view.glideToShare(end, ROAD_END_DOWN_VIEW, CAMERA_RECENTRE_MS)
  }

  track(target: Vec2) {
    this.view.glideTo(target, 600)
  }

  stopFollowing(): void {
    this.view.stopFollow()
  }

  /** A drag of this many art pixels moves the view (the world slides with the finger). */
  panBy(dx: number, dy: number): void {
    this.view.panBy(dx, dy, this.collision, this.player.areaScale)
  }

  /** Where the view rests in the room on show while it follows the player (`farm/roomView`); none outdoors. */
  frameRoom(stretch: ViewStretch | undefined): void {
    this.room = stretch
    this.view.frameRoom(stretch)
  }

  /** Move from one screen-space pivot to another, accounting for zoom before and after the gesture. */
  frame(fromX: number, fromY: number, x: number, y: number, ratio: number) {
    const camera = this.scene.cameras.main
    const before = camera.zoom
    const zoom = clampZoom(before * ratio, this.farZoom)
    if (zoom === before && x === fromX && y === fromY) return
    this.stopFollowing()
    if (zoom !== before) {
      camera.setZoom(zoom)
      preferences.set(this.scene.game, zoom)
    }
    this.panBy(
      pivotShift(fromX, x, camera.width / 2, before, zoom),
      pivotShift(fromY, y, camera.height / 2, before, zoom),
    )
  }

  get position(): Vec2 {
    return this.player.position
  }
}
