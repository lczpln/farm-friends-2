import { FARM_PIECE, MAP_ID, isLineClear, type Vec2 } from '@ff2/shared'
import Phaser from 'phaser'
import { FarmDecorations } from '../FarmDecorations'
import type { FarmClearing } from '../FarmClearing'
import { FarmInterior } from '../interior/FarmInterior'
import { OthersOnFarm } from '../OthersOnFarm'
import { FarmEditing } from './FarmEditing'
import { FarmField } from './FarmField'
import { FarmGardens } from './FarmGardens'
import { FarmHand } from './FarmHand'
import { FarmLayoutSync } from './FarmLayoutSync'
import type { FarmMap } from './FarmMap'
import { FarmVisits } from './FarmVisits'
import { FarmWorks } from './FarmWorks'
import { FarmYard } from './FarmYard'
import { makeClearing } from './makeClearing'
import { Windows } from '../../ui/window/Windows'

/**
 * What the farm is made of, one section for each thing it does. A section keeps its own state and asks the others
 * through here; what they are all asked together (whether something holds the screen, where the farmer is) is answered
 * here too. Made anew each time the farm opens, so nothing of the last farm answers on a friend's (#439).
 *
 * Something new on the farm is a section, or a piece of one: never one more part of `FarmScene`.
 */
export class FarmSections {
  readonly field: FarmField
  hand!: FarmHand
  editing!: FarmEditing
  gardens!: FarmGardens
  // The sections above are asked for these while the farm is still being built.
  clearing: FarmClearing | undefined
  works: FarmWorks | undefined
  visits: FarmVisits | undefined
  yard: FarmYard | undefined
  interior: FarmInterior | undefined
  decorations: FarmDecorations | undefined
  private layoutSync: FarmLayoutSync | undefined

  constructor(private readonly scene: FarmMap) {
    this.field = new FarmField(scene, this)
  }

  /** The farmers, the HUD and the rest of the base stand: everything else on the farm does too, in the order it leans on. */
  stand(): void {
    const { scene } = this
    this.hand = new FarmHand(scene, this)
    this.gardens = new FarmGardens(scene, this)
    this.editing = new FarmEditing(scene, this)
    this.clearing = makeClearing(scene, this)
    this.gardens.stand()
    this.works = new FarmWorks(scene, this)
    this.visits = new FarmVisits(scene, this)
    this.yard = new FarmYard(scene, this)
    // The fences block the ground only once they stand (the blockers ask for their footprints).
    this.clearing.reblockGround()
    this.interior = this.makeInterior()
    if (!scene.session.canWork) this.showOwnerAtWork(this.interior)
    this.decorations = this.makeDecorations(this.interior)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.yard?.close())
  }

  /** His queue stands: what gives him work. */
  start(): void {
    this.hand.start()
    this.editing.start()
    this.layoutSync = new FarmLayoutSync(this.scene, this)
    this.layoutSync.update()
    this.yard?.start()
  }

  // --- What the sections are asked together ---------------------------------------------------------------------------------

  /** Where the farmer is: the yard, a building, or on the way into or out of one (null). */
  get currentArea() {
    return this.interior?.busy ? null : (this.interior?.area ?? MAP_ID.farm)
  }

  get isOutdoors(): boolean {
    return this.currentArea === MAP_ID.farm
  }

  /** Nothing can be played now: disconnected, at a meal or while a farm edit is in progress. */
  get isStopped(): boolean {
    return this.scene.held || this.scene.meals.isEating
  }

  /** A show of the farm's own has the farmer or the screen. */
  get isShowing(): boolean {
    const { interior, works, visits, yard } = this
    return (
      !!visits?.thefts.dog?.story.busy ||
      !!yard?.dogNameSheet.isOpen ||
      !!yard?.invitation?.isOpen ||
      !!works?.bench?.isOpen ||
      !!interior?.busy ||
      !!interior?.coop.milking ||
      !!works?.repairs.site?.busy ||
      !!visits?.isWaiting ||
      this.editing.isActive ||
      this.gardens.busy
    )
  }

  /** An edit, a sheet, the menu, bubbles, a show or Danilo's lines hold the screen. */
  get isScreenHeld(): boolean {
    const { bubbles, feel } = this.scene
    return (
      this.editing.isActive ||
      bubbles.isOpen ||
      Windows.of(this.scene).isAnyOpen ||
      feel.levelUp.shownLevel !== null ||
      this.gardens.busy ||
      (this.yard?.danilo.speaking ?? false)
    )
  }

  /** Nothing goes on out in the yard: a guest may come up. */
  get isQuietOutside(): boolean {
    const { scene, yard } = this
    return (
      scene.hasArrived &&
      this.isOutdoors &&
      !document.hidden &&
      !this.isStopped &&
      !this.isScreenHeld &&
      !yard?.mailbox?.isOpen &&
      !yard?.tour?.step &&
      !scene.fishing?.ownsTap &&
      !yard?.jar?.takesStage
    )
  }

  /** Whether a straight step between two ground points (tiles) meets nothing, in the yard or in the room he is in. */
  isStepClear(from: Vec2, to: Vec2): boolean {
    return isLineClear((this.interior?.roomMap ?? this.scene.map).collision, from, to)
  }

  /** A piece of the map stands somewhere else now: what hangs on it follows. */
  pieceMoved(index: number): void {
    const { map, pieceImages, occlusion, interactions } = this.scene
    const { id, piece, position } = map.pieces[index]!
    if (piece === FARM_PIECE.house) this.interior?.moved(position)
    occlusion.moved(pieceImages[index]!)
    interactions.moveFoot(id, position)
    this.clearing?.reblockGround()
  }

  // --- In time ----------------------------------------------------------------------------------------------------------------

  /** The player's doc changed. */
  docChanged(): void {
    const { store, hud, bag } = this.scene
    this.clearing?.sync()
    hud.updateEnergy(store.now())
    if (!bag.showingBag) bag.refresh()
    // The can's water and the seeds left change as the farmer works.
    this.hand.touch.held.refreshToolChip()
    this.hand.touch.seeds.refresh()
    this.yard?.tour?.refresh()
    this.works?.repairs.sync()
  }

  /** Once a second: water runs out, crops move on, the box is paid at midnight. */
  refresh(): void {
    this.field.refresh()
    this.clearing?.sync()
    this.gardens.uncoverSigns()
    this.yard?.refresh(this.scene.store.now())
    // A visitor sees a repair Tio finished on the owner's farm (the room's view).
    this.works?.repairs.sync()
  }

  /** Once a frame, after everybody was drawn. */
  update(deltaMs: number): void {
    const { scene, editing, works } = this
    const isAway = !this.isOutdoors
    const isEditing = editing.isActive
    works?.repairs.site?.update(deltaMs, !isAway)
    this.layoutSync?.update()
    works?.update(isEditing || isAway)
    editing.mover?.update(deltaMs, scene.isConnectionDown)
    this.decorations?.update(deltaMs, scene.store.now(), isAway, isEditing)
    this.visits?.thefts.update()
    this.gardens.update()
    this.yard?.update(deltaMs)
    this.field.update()
  }

  // --- Its buildings and what the owner placed ------------------------------------------------------------------------------

  private makeInterior(): FarmInterior {
    const { scene } = this
    const { room, session, map, player, walker, bubbles, audio, lighting, overlay, ui, effects, feel } = scene
    const { walkUp, toast, pieceImages, remote } = scene
    return new FarmInterior({
      scene,
      room: room!,
      session,
      yard: map,
      yardImages: pieceImages,
      player,
      walker,
      bubbles,
      audio,
      lighting,
      overlay,
      ui,
      space: feel.space,
      feedback: feel.feedback,
      effects,
      deeds: remote.deeds,
      say: (message) => toast.show(message),
      walk: (x, y, arrive) => walkUp.to({ x, y }, arrive),
      walkBeside: (place, use) => walkUp.beside(place, use),
    })
  }

  private makeDecorations(interior: FarmInterior): FarmDecorations {
    const { scene } = this
    const decorations = new FarmDecorations(
      scene,
      scene.room!,
      scene.map,
      scene.pieceImages,
      scene.audio,
      scene.lighting,
      scene.player,
      scene.remote,
      scene.sky!,
      scene.store.doc,
      () => interior.placedViews(),
    )
    interior.onPlaced = () => decorations.refresh()
    interior.ownFarmer = scene.interactions.ownFarmer
    return decorations
  }

  /** A friend's farm shows what its owner does on it. */
  private showOwnerAtWork(interior: FarmInterior): void {
    const { effects, audio, remote } = this.scene
    const { crops, visitorPlots } = this.field
    if (!remote.deeds) return
    new OthersOnFarm({
      scene: this.scene,
      deeds: remote.deeds,
      effects,
      audio,
      popCrop: ({ u, v }) => (interior.estufa ?? crops).popAt(u, v),
      refreshPlots: () => (interior.estufa ? interior.estufa.sync() : visitorPlots?.refresh()),
      animals: () => interior.coop.room,
      imageOf: (pieceId) => interior.imageOf(pieceId),
    })
  }
}
