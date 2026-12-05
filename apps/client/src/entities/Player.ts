import {
  facingOfTileDelta,
  moveWithCollision,
  screenDirectionToTile,
  tileToWorld,
  vec2,
  WALK_SPEED_TILES_PER_SECOND,
  type CollisionGrid,
  type Facing,
  type Vec2,
} from '@ff2/shared'
import type Phaser from 'phaser'
import { FARMER_PLACEHOLDER_BACK_KEY, FARMER_PLACEHOLDER_FRONT_KEY, FOOT_SHADOW_KEY } from '../constants/assets'
import { DEPTH } from '../constants/depth'
import { WALK_BOB_HEIGHT_PX, WALK_BOBS_PER_TILE } from '../constants/player'
import { SHADOW_ALPHA } from '../constants/shadow'
import { PathWalker } from '../movement/PathWalker'
import { depthOfFoot } from '../world/depth'

const MS_PER_SECOND = 1000
const FACES_AWAY: ReadonlySet<Facing> = new Set(['up', 'up-left', 'up-right'])
const FACES_LEFT: ReadonlySet<Facing> = new Set(['left', 'up-left', 'down-left'])

/**
 * The local player's character: a ground position in tiles (the truth) and the sprites that show it.
 * Moves by keyboard direction or along a tapped path; keyboard input cancels the path.
 */
export class Player {
  /** Ground position of the foot, in tiles. */
  readonly position: Vec2
  facing: Facing = 'down'
  readonly sprite: Phaser.GameObjects.Image
  private readonly shadow: Phaser.GameObjects.Image
  private readonly walker = new PathWalker()
  private readonly world = vec2()
  private readonly moved = vec2()
  private readonly direction = vec2()
  private walkedTiles = 0
  private textureKey = FARMER_PLACEHOLDER_FRONT_KEY

  constructor(
    scene: Phaser.Scene,
    start: Vec2,
    private readonly grid: CollisionGrid,
  ) {
    this.position = vec2(start.x, start.y)
    this.shadow = scene.add.image(0, 0, FOOT_SHADOW_KEY).setAlpha(SHADOW_ALPHA).setDepth(DEPTH.shadows)
    this.sprite = scene.add.image(0, 0, FARMER_PLACEHOLDER_FRONT_KEY).setOrigin(0.5, 1)
    this.syncSprites(false)
  }

  get isWalkingPath(): boolean {
    return this.walker.isWalking
  }

  get pathDestination(): Vec2 | undefined {
    return this.walker.destination
  }

  walkPath(waypoints: readonly Vec2[]): void {
    this.walker.follow(waypoints)
  }

  stopPath(): void {
    this.walker.stop()
  }

  /** Advances the character by one frame; `screenX/Y` is the keyboard direction on screen (-1..1 each). */
  update(deltaMs: number, screenX: number, screenY: number): void {
    const distance = (WALK_SPEED_TILES_PER_SECOND * deltaMs) / MS_PER_SECOND
    const startU = this.position.x
    const startV = this.position.y
    if (screenX !== 0 || screenY !== 0) {
      this.walker.stop()
      screenDirectionToTile(screenX, screenY, this.direction)
      moveWithCollision(this.grid, this.position, this.direction.x * distance, this.direction.y * distance)
    } else if (this.walker.isWalking) {
      this.walker.step(this.grid, this.position, distance, this.moved)
    }
    const du = this.position.x - startU
    const dv = this.position.y - startV
    const walking = du !== 0 || dv !== 0
    if (walking) {
      this.facing = facingOfTileDelta(du, dv, this.facing)
      this.walkedTiles += Math.hypot(du, dv)
    } else {
      this.walkedTiles = 0
    }
    this.syncSprites(walking)
  }

  private syncSprites(walking: boolean): void {
    tileToWorld(this.position.x, this.position.y, this.world)
    const bob = walking
      ? Math.round(Math.abs(Math.sin(this.walkedTiles * WALK_BOBS_PER_TILE * Math.PI)) * WALK_BOB_HEIGHT_PX)
      : 0
    const textureKey = FACES_AWAY.has(this.facing) ? FARMER_PLACEHOLDER_BACK_KEY : FARMER_PLACEHOLDER_FRONT_KEY
    if (textureKey !== this.textureKey) {
      this.textureKey = textureKey
      this.sprite.setTexture(textureKey)
    }
    this.sprite
      .setFlipX(FACES_LEFT.has(this.facing))
      .setPosition(this.world.x, this.world.y - bob)
      .setDepth(depthOfFoot(this.world.y))
    this.shadow.setPosition(this.world.x, this.world.y)
  }
}
