import Phaser from 'phaser'
import { PIECES_ATLAS_KEY } from '../../constants/assets'
import { DISTANT_BIRDS } from '../../constants/entry'

const MS_PER_SECOND = 1000

/** A rectangle of the backdrop (its own px) the birds cross. */
export interface SkyBand {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

/**
 * Now and then a few birds cross the sky band far away: they flap a few beats (the drawn poses
 * DISTANT_BIRDS.flapFrames), glide a while on open wings, and flap again, moving by whole px. They live in `layer`
 * (laid just above the sky, under the hills) and stop with the scene.
 */
export function flyDistantBirds(scene: Phaser.Scene, layer: Phaser.GameObjects.Container, band: SkyBand): void {
  if (!DISTANT_BIRDS.flapFrames.every((frame) => scene.textures.get(PIECES_ATLAS_KEY).has(frame))) return
  const sendFlock = () => {
    launchFlock(scene, layer, band)
    scene.time.delayedCall(Phaser.Math.Between(...DISTANT_BIRDS.gapMs), sendFlock)
  }
  scene.time.delayedCall(DISTANT_BIRDS.firstDelayMs, sendFlock)
}

function launchFlock(scene: Phaser.Scene, layer: Phaser.GameObjects.Container, band: SkyBand): void {
  const leftward = Math.random() < 0.5
  const size = Phaser.Math.Between(...DISTANT_BIRDS.flock)
  const y = band.y + Phaser.Math.FloatBetween(...DISTANT_BIRDS.heightShare) * band.height
  for (let i = 0; i < size; i += 1) {
    const [behind, aside] = DISTANT_BIRDS.flockOffset
    flyBird(scene, layer, band, leftward, i * behind, y + (i % 2 ? aside : -aside) * Math.ceil(i / 2))
  }
}

/** One bird across the band: starts just outside it, `lag` px behind the flock's lead, and leaves on the far side. */
function flyBird(
  scene: Phaser.Scene,
  layer: Phaser.GameObjects.Container,
  band: SkyBand,
  leftward: boolean,
  lag: number,
  y: number,
): void {
  const [first] = DISTANT_BIRDS.flapFrames
  const bird = scene.add.image(0, Math.round(y), PIECES_ATLAS_KEY, first)
  layer.add(bird)
  const margin = bird.width + lag
  const startX = leftward ? band.x + band.width + margin : band.x - margin
  const travel = band.width + margin * 2
  const speed = DISTANT_BIRDS.speedPxPerSecond * Phaser.Math.FloatBetween(...DISTANT_BIRDS.speedSpread)
  const startedAt = scene.time.now
  let pose = 0
  let flapsLeft = Phaser.Math.Between(...DISTANT_BIRDS.flapsPerBurst)
  let glideUntil = 0
  let nextPoseAt = startedAt
  const fly = () => {
    const now = scene.time.now
    const moved = Math.floor(((now - startedAt) * speed) / MS_PER_SECOND)
    if (moved > travel) {
      scene.events.off(Phaser.Scenes.Events.UPDATE, fly)
      bird.destroy()
      return
    }
    bird.x = leftward ? startX - moved : startX + moved
    if (now < glideUntil || now < nextPoseAt) return
    pose = (pose + 1) % DISTANT_BIRDS.flapFrames.length
    bird.setFrame(DISTANT_BIRDS.flapFrames[pose] ?? first)
    nextPoseAt = now + DISTANT_BIRDS.poseMs
    if (pose !== 0) return
    flapsLeft -= 1
    if (flapsLeft > 0) return
    bird.setFrame(DISTANT_BIRDS.glideFrame)
    pose = DISTANT_BIRDS.glidePose
    glideUntil = now + Phaser.Math.Between(...DISTANT_BIRDS.glideMs)
    flapsLeft = Phaser.Math.Between(...DISTANT_BIRDS.flapsPerBurst)
  }
  scene.events.on(Phaser.Scenes.Events.UPDATE, fly)
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, fly))
}
