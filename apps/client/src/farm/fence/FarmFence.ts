import {
  FARM_COMMAND,
  FARM_REFUSAL,
  fenceFoot,
  fenceItemOf,
  type FenceRun,
  type GroundPolygon,
  type Vec2,
} from '@ff2/shared'
import { loudnessAt } from '../../audio/earshot'
import { SOUND } from '../../constants/audio'
import { EFFECT } from '../../constants/effects'
import { FENCE_LANDING } from '../../constants/fence'
import { FEEL } from '../../constants/ui'
import type { GameFeedback } from '../../state/GameFeedback'
import type { BagPanel } from '../../ui/BagPanel'
import type { FlyingIcons } from '../../ui/kit/FlyingIcons'
import type { ScreenSpace } from '../ScreenSpace'
import type { WorkEffects } from '../WorkEffects'
import { FenceGates } from './FenceGates'
import { FenceLayer, type FenceLayerParts } from './FenceLayer'
import { FenceLaying, type FenceLayingParts } from './FenceLaying'

interface FarmFenceParts extends Omit<FenceLayerParts, 'landed' | 'tappable'>, Omit<FenceLayingParts, 'layer'> {
  /** The fence that stands now: the owner's doc, or what the room shows a visitor. */
  standing: readonly FenceRun[]
  effects: WorkEffects
  feedback: GameFeedback
  bag: BagPanel
  flying: FlyingIcons
  space: ScreenSpace
  /** Where the player stands (tiles). */
  ear: () => Vec2
  /** The ground it blocks changed. */
  moved: () => void
}

/** The decoration fence of a farm: what stands, laying more, storing it and its gates. */
export class FarmFence {
  readonly laying: FenceLaying
  readonly gates: FenceGates
  private readonly layer: FenceLayer

  constructor(private readonly p: FarmFenceParts) {
    this.layer = new FenceLayer({
      ...p,
      tappable: p.session.canWork,
      landed: (run, index, last) => this.landed(run, index, last),
    })
    this.layer.sync(p.standing, false)
    this.laying = new FenceLaying({ ...p, layer: this.layer })
    this.gates = new FenceGates(this.layer, p.audio)
  }

  get runs(): FenceRun[] {
    return this.layer.runs
  }

  footprints(): GroundPolygon[] {
    return this.layer.footprints()
  }

  /** The farm's fence is now this one. */
  show(runs: readonly FenceRun[] = []): void {
    if (this.layer.sync(runs, true)) this.p.moved()
  }

  imageOf(run: FenceRun): Phaser.GameObjects.Image | undefined {
    return this.layer.imageOf(run)
  }

  /** How many pieces the straight line of a tapped run has. */
  lineLength(pieceId: number): number {
    const run = this.layer.runOfPiece(pieceId)
    return run ? this.layer.lineOf(run).length : 0
  }

  /** Puts the tapped run back in the Bolsa, alone or with its whole line. */
  store(pieceId: number, wholeLine: boolean): void {
    const tapped = this.layer.runOfPiece(pieceId)
    if (!tapped) return
    const { session, audio, feedback, space, flying, bag } = this.p
    const runs = wholeLine ? this.layer.lineOf(tapped) : [tapped]
    const from = runs.map((run) => {
      const { x, y } = this.layer.imageOf(run)!
      return { iconId: fenceItemOf(run), at: space.toScreen({ x, y }) }
    })
    const { refusal } = session.run({ type: FARM_COMMAND.guardarCerca, runs })
    if (refusal) {
      if (refusal === FARM_REFUSAL.bagFull) feedback.emit('bagFull', { toast: true })
      else audio.play(SOUND.denied)
      return
    }
    from.slice(0, FEEL.maxCoinsFlying).forEach(({ iconId, at }, index) =>
      flying.fly(
        iconId,
        at,
        () => bag.buttonCentre(),
        1,
        () => {
          if (index > 0) return
          audio.play(SOUND.toolStowed)
          bag.pulseButton()
        },
      ),
    )
  }

  private landed(run: FenceRun, index: number, last: boolean): void {
    const { effects, audio, ear, session } = this.p
    const foot = fenceFoot(run)
    effects.playAtPoint(EFFECT.dust, foot.x, foot.y)
    if (session.canWork) {
      if (index === 0) audio.play(SOUND.fenceKnock, 0)
      else audio.playInRow(SOUND.fenceKnock)
      if (last) effects.shake(FENCE_LANDING.shake.px, FENCE_LANDING.shake.ms)
    } else audio.play(SOUND.fenceKnock, undefined, loudnessAt(foot, ear()))
  }
}
