import { tileToWorld, vec2, type Vec2 } from '@ff2/shared'
import Phaser from 'phaser'
import { PIECES_ATLAS_KEY } from '../constants/assets'
import { SOUND } from '../constants/audio'
import { DEPTH } from '../constants/depth'
import { BAT_PATHS, ROOST } from '../constants/mineBats'
import { prefersReducedMotion } from '../ui/kit/feel'
import { batCount, batPose, stirsRoost } from './batFlight'

interface Bat {
  path: (typeof BAT_PATHS)[number]
  prefix: string
  body: Phaser.GameObjects.Image
  shadow: Phaser.GameObjects.Image
}

/** A purely visual roost. No physics, input, map blockers or network state. The mine's light falls on the bats as on any piece. */
export class MineBats {
  private readonly bats: Bat[] = []
  private readonly wall = tileToWorld(ROOST.tile.x, ROOST.tile.y, vec2())
  private elapsed = -1

  constructor(
    scene: Phaser.Scene,
    floor: number,
    private readonly play: (id: string) => void,
  ) {
    const count = batCount(floor)
    if (!count) return
    const albino = Math.random() < ROOST.albinoChance ? Math.floor(Math.random() * count) : -1
    for (const [i, path] of BAT_PATHS.slice(0, count).entries()) {
      const prefix = i === albino ? ROOST.palePrefix : ROOST.prefix
      const picture = () => scene.add.image(0, 0, PIECES_ATLAS_KEY, prefix + ROOST.sleepFrame)
      const shadow = picture()
        .setLighting(false)
        .setTintMode(Phaser.TintModes.FILL)
        .setTint(ROOST.shadow)
        .setDepth(ROOST.depth - 1)
      const body = picture().setDepth(ROOST.depth)
      if (i === albino) body.setTint(ROOST.paleTint)
      const bat = { path, prefix, shadow, body }
      this.draw(bat)
      this.bats.push(bat)
    }
  }

  rockBroken(at: Vec2): void {
    if (this.bats.length && this.elapsed < 0 && stirsRoost(at, ROOST.breakTiles)) this.wake()
  }

  update(deltaMs: number, player: Vec2): void {
    if (!this.bats.length) return
    if (this.elapsed < 0) {
      if (!stirsRoost(player, ROOST.approachTiles)) return
      this.wake()
    }
    this.elapsed += deltaMs
    for (let i = this.bats.length - 1; i >= 0; i--) {
      const bat = this.bats[i]!
      if (!this.draw(bat)) this.remove(i)
    }
  }

  private wake(): void {
    this.elapsed = 0
    this.play(this.bats.length === 1 ? SOUND.bat : SOUND.batFlock)
    if (prefersReducedMotion()) while (this.bats.length) this.remove(this.bats.length - 1)
  }

  private remove(index: number): void {
    const [bat] = this.bats.splice(index, 1)
    bat!.body.destroy()
    bat!.shadow.destroy()
  }

  private draw({ body, shadow, path, prefix }: Bat): boolean {
    const pose = batPose(path, this.elapsed)
    if (!pose) return false
    const { frame, scale, alpha, overFloor } = pose
    const x = Math.round(this.wall.x + pose.x)
    const y = Math.round(this.wall.y - ROOST.above + pose.y)
    const name = prefix + frame
    if (body.frame.name !== name) {
      body.setFrame(name)
      shadow.setFrame(name)
    }
    body.setPosition(x, y).setScale(scale).setAngle(pose.angle).setAlpha(alpha)
    const depth = overFloor === 1 ? DEPTH.shadows : ROOST.depth - 1
    if (shadow.depth !== depth) shadow.setDepth(depth)
    shadow
      .setPosition(x + ROOST.shadowOffset, y + ROOST.shadowOffset + Math.round(ROOST.shadowDrop * overFloor))
      .setScale(scale, scale * (1 - 0.65 * overFloor))
      .setAlpha(alpha * 0.5)
    return true
  }
}
