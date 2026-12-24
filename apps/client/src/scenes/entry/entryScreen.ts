import Phaser from 'phaser'
import { atDensity, type CharacterLook } from '@ff2/shared'
import type { FarmSummary, PlayerProfile } from '../../account/AccountGateway'
import type { StartupProgress } from '../../ui/LoadingScreen'
import type { EntryStep } from '../../account/entryRoute'
import { COLOUR, ENTRY_DEPTH, ENTRY_QUERY_FLAG, LAYOUT, TIMING } from '../../constants/entry'
import { ENTRY_SCENE } from '../../constants/entryArt'
import { DEBUG_QUERY_FLAG, PERF_QUERY_FLAG } from '../../constants/debug'
import { SCENE_KEY } from '../../constants/scenes'

const query = new URLSearchParams(window.location.search)
/** Scripted checks (?debug, ?perf) go straight to the farm, unless ?entrada asks for the entry screens. */
export const ENTRY_SKIPPED = (query.has(DEBUG_QUERY_FLAG) || query.has(PERF_QUERY_FLAG)) && !query.has(ENTRY_QUERY_FLAG)

/** What the farm scene is started with. */
export interface FarmSceneData {
  splash?: boolean | StartupProgress
  look?: CharacterLook
  /** The farm made on the creation screen; a new save starts from it. */
  farm?: FarmSummary
  /** Came through the village gate (the farm's name card shows; the server already placed the farmer). */
  arrived?: boolean
  /** A friend's farm to visit, by its name (from a trail gate, #457); one's own farm when absent. */
  visit?: string
}

/** Goes to the screen of an entry step, handing it the profile it needs. */
/** What the next screen needs from the profile (the name stays with the server). */
export type StepProfile = Pick<PlayerProfile, 'character' | 'farm'>

export function goToStep(
  scene: Phaser.Scene,
  step: EntryStep,
  profile: StepProfile | null,
  startup?: StartupProgress,
): void {
  const enter = () => {
    if (step === 'login') scene.scene.start(SCENE_KEY.login)
    else if (step === 'character') scene.scene.start(SCENE_KEY.character, {})
    else if (step === 'farm-creation') scene.scene.start(SCENE_KEY.farmCreation, { look: profile?.character })
    else {
      const data: FarmSceneData = {
        splash: startup ?? true,
        look: profile?.character ?? undefined,
        farm: profile?.farm ?? undefined,
      }
      scene.scene.start(SCENE_KEY.farm, data)
    }
  }
  if (scene.scene.key === SCENE_KEY.title && step === 'farm') enter()
  else fadeOutThen(scene, enter)
}

export function fadeOutThen(scene: Phaser.Scene, then: () => void): void {
  scene.cameras.main.fadeOut(TIMING.fadeMs, 0, 0, 0)
  scene.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, then)
}

export function fadeIn(scene: Phaser.Scene): void {
  scene.cameras.main.fadeIn(TIMING.fadeMs, 0, 0, 0)
}

/** A full-screen picture, centred across and laid from the top (the house sits in the upper part). */
export function addBackdrop(scene: Phaser.Scene, sceneId: string): Phaser.GameObjects.Image {
  return scene.add
    .image(Math.round(scene.scale.width / 2), 0, sceneId)
    .setOrigin(0.5, 0)
    .setDepth(ENTRY_DEPTH.backdrop)
}

export function addLogo(scene: Phaser.Scene): Phaser.GameObjects.Image {
  const logo = scene.add.image(0, 0, ENTRY_SCENE.logo).setOrigin(0.5, 0).setDepth(ENTRY_DEPTH.widgets)
  return logo.setPosition(Math.round(scene.scale.width / 2), LAYOUT.logoTop)
}

/** The veil goes past the screen, so a shaking camera never uncovers its edge. */
const VEIL_SPILL = atDensity(8)

/** A black veil over the backdrop, so a panel in front of it stands out. */
export function addVeil(
  scene: Phaser.Scene,
  alpha: number,
  depth: number = ENTRY_DEPTH.overlay - 1,
): Phaser.GameObjects.Rectangle {
  return scene.add
    .rectangle(
      -VEIL_SPILL,
      -VEIL_SPILL,
      scene.scale.width + VEIL_SPILL * 2,
      scene.scale.height + VEIL_SPILL * 2,
      COLOUR.fadeBlack,
      alpha,
    )
    .setOrigin(0, 0)
    .setDepth(depth)
}

/**
 * Darkens the screen from `top` down only, fading in over `fadePx` above it, so the controls stand out while the sky
 * and what stands above them keep the scene's daylight.
 */
export function addLowerVeil(
  scene: Phaser.Scene,
  top: number,
  fadePx: number,
  alpha: number,
  depth: number,
): Phaser.GameObjects.Graphics {
  const { width, height } = scene.scale
  const fadeTop = top - fadePx
  return scene.add
    .graphics()
    .fillGradientStyle(COLOUR.fadeBlack, COLOUR.fadeBlack, COLOUR.fadeBlack, COLOUR.fadeBlack, 0, 0, alpha, alpha)
    .fillRect(0, fadeTop, width, fadePx)
    .fillStyle(COLOUR.fadeBlack, alpha)
    .fillRect(0, top, width, height - top)
    .setDepth(depth)
}

/**
 * Restarts the scene with its state when the game changes size, so the layout is computed again. Phaser also sends
 * RESIZE when the canvas only moves on the page (a click on a text field can scroll it a pixel): that keeps the layout,
 * and restarting would flash the screen and drop the field's focus. Nor does it while `busy` (a short show that ends in
 * a new layout by itself).
 */
export function relayoutOnResize(scene: Phaser.Scene, state: () => object, busy: () => boolean = () => false): void {
  const laidOutFor = { width: scene.scale.width, height: scene.scale.height }
  const restart = () => {
    if (busy() || (scene.scale.width === laidOutFor.width && scene.scale.height === laidOutFor.height)) return
    scene.scene.restart(state())
  }
  scene.scale.on(Phaser.Scale.Events.RESIZE, restart)
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.scale.off(Phaser.Scale.Events.RESIZE, restart))
}
