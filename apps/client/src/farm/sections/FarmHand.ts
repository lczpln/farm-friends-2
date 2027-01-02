import { FARM_COMMAND, FARM_REFUSAL } from '@ff2/shared'
import { SoilPainter } from '../../interaction/SoilPainter'
import type { MapChores } from '../../scenes/base/mapTypes'
import { WorkQueue } from '../../work/WorkQueue'
import { AreaControl } from '../AreaControl'
import { FarmSites } from '../FarmSites'
import { FarmTouch } from '../touch/FarmTouch'
import { FarmWorkFlow } from '../FarmWorkFlow'
import { SeedCrate } from '../SeedCrate'
import { TOOL_AREAS } from '../ToolAreas'
import { TreeSeedRefusal } from '../TreeSeedRefusal'
import type { FarmMap } from './FarmMap'
import type { FarmSections } from './FarmSections'

/** The farmer's hand on the farm: the tool or the seed in it, the plots it marks and what a touch does with the farm's things. */
export class FarmHand {
  readonly painter: SoilPainter
  readonly work: WorkQueue
  workFlow!: FarmWorkFlow
  touch!: FarmTouch
  /** The work area of the hoe and the can on the owner's farm (#401): its pick on the chip and its outline. */
  area: AreaControl | undefined
  private sites!: FarmSites

  constructor(
    private readonly scene: FarmMap,
    private readonly farm: FarmSections,
  ) {
    this.work = new WorkQueue(scene, scene.player, scene.map.collision, (job) => this.workFlow.perform(job))
    this.painter = new SoilPainter(
      (cell, action, seedId, fromDrag, axis) => this.workFlow.markCell(cell, action, seedId, fromDrag, axis),
      (cell, action) => this.workFlow.worksCell(cell, action),
    )
    scene.session.on('answered', (command, outcome) => this.workFlow.answered(command, outcome))
    scene.session.on('refused', (refusal, command) => {
      if (refusal === FARM_REFUSAL.locked && command?.type === FARM_COMMAND.plant)
        this.workFlow.refused(FARM_REFUSAL.locked, { u: command.u, v: command.v }, false, command.seedId)
    })
  }

  /** The marked plots, as his queue of chores works them. */
  get ground(): MapChores['ground'] {
    return {
      plots: this.work,
      markedEnergy: () => this.workFlow.markedEnergy(),
      isPainting: () => this.painter.paintsOnDrag && this.scene.input.activePointer.isDown,
    }
  }

  /** His queue stands: what he does and what a touch asks of him, once everything they use is built. */
  start(): void {
    this.sites = this.makeSites()
    this.workFlow = this.makeWorkFlow()
    this.area = this.makeArea()
    this.touch = this.makeTouch()
  }

  /** Whether what is in the hand has the finger: a drag then marks the ground and never pans. */
  get hasFinger(): boolean {
    return this.painter.paintsOnDrag || this.touch.gestures.feeding || this.touch.held.laysFence
  }

  putAway(): void {
    this.touch.held.putToolAway()
  }

  private makeSites(): FarmSites {
    const { scene, farm } = this
    const { map, interactions, session, player, audio, feel, effects, bag, hud, toast } = scene
    return new FarmSites({
      scene,
      map,
      interactions,
      session,
      player,
      chores: scene.queue.chores,
      audio,
      feedback: feel.feedback,
      effects,
      space: feel.space,
      bag,
      bagViews: scene.ui.bagViews,
      well: farm.field.well,
      // Tia Lurdinha's seeds by the gate (#135).
      seedCrate: session.canWork ? new SeedCrate({ scene, session, bag, hud, toast, audio }) : undefined,
      chest: () => farm.yard?.chest,
      chestGrowth: () => farm.yard?.chestGrowth,
    })
  }

  private makeWorkFlow(): FarmWorkFlow {
    const { scene, farm, work } = this
    const { interactions, effects, player, store, map, audio, feel, toast } = scene
    return new FarmWorkFlow({
      scene,
      plots: farm.field.plots,
      work,
      chores: scene.queue.chores,
      crops: farm.field.crops,
      clearing: farm.clearing!,
      interactions,
      effects,
      player,
      store,
      map,
      audio,
      feedback: feel.feedback,
      toast,
      space: feel.space,
      pulseGardenSign: (cell) => farm.gardens.pulseSign(cell),
      treeRefusal: new TreeSeedRefusal(scene, toast, audio),
      areas: TOOL_AREAS,
    })
  }

  private makeArea(): AreaControl | undefined {
    const { scene, work, workFlow, painter } = this
    const { store, audio, player, costTag } = scene
    const { plots } = this.farm.field
    if (!plots) return undefined
    return new AreaControl({
      scene,
      areas: TOOL_AREAS,
      store,
      audio,
      painter,
      player,
      plots,
      work,
      workFlow,
      costTag,
      refreshChip: () => this.touch.held.refreshToolChip(),
    })
  }

  private makeTouch(): FarmTouch {
    const { scene, farm, painter, work, sites, workFlow } = this
    const { map, session, store, player, audio, interactions, bubbles, walker, walkUp, pan, hud, bag, toast } = scene
    const { theftErrands, luckErrands } = farm.visits!.makeErrands()
    return new FarmTouch({
      nursery: () => farm.works?.nursery,
      monjolo: () => farm.works?.monjolo,
      oven: () => farm.works?.oven,
      bench: () => farm.works?.bench,
      repairs: () => farm.works?.repairs,
      nameDog: () => farm.yard?.nameDog(),
      chestGrowth: () => farm.yard?.chestGrowth,
      mailbox: () => farm.yard?.mailbox,
      jar: () => farm.yard?.jar,
      thefts: () => farm.visits?.thefts,
      wilds: farm.clearing!.wilds,
      theftErrands,
      luckErrands,
      fence: () => farm.editing.fence,
      gardenGate: (id) => farm.gardens.gateOf(id),
      decorate: (id) => {
        bubbles.close()
        farm.decorations?.use(id, (place, use) => walkUp.beside(place, use))
      },
      storeDecoration: (placed) => farm.editing.store(placed),
      move: (id) => farm.editing.move(id),
      playBlocked: () => farm.isStopped,
      interior: farm.interior,
      plots: farm.field.plots,
      crops: farm.field.crops,
      area: () => this.area,
      painter,
      work,
      sites,
      workFlow,
      scene,
      map,
      session,
      room: scene.room!,
      store,
      player,
      audio,
      feedback: scene.feel.feedback,
      interactions,
      bubbles,
      walker,
      pan,
      chores: scene.queue.chores,
      fishing: scene.fishing?.spot,
      rod: scene.fishing!.rod,
      startsOnUi: (over) => scene.startsOnUi(over),
      showBubbles: (target) => scene.showBubbles(target),
      chip: scene.chip,
      costTag: scene.costTag,
      hud,
      bag,
      toast,
      walkBeside: (place, use) => walkUp.beside(place, use),
      horses: scene.horses!,
    })
  }
}
