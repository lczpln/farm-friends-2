import {
  FOREST_NAME,
  ForestGround,
  isTreeSeedId,
  MAP_ID,
  TREE_SEED,
  type GameMap,
  type MapDoor,
  type TravelReply,
  type TreeSeedId,
  type Vec2,
} from '@ff2/shared'
import { musicAt } from '../audio/PlaceSoundscape'
import { BOARDED_MOUTH_SOUND, FOREST_MUSIC, SOUND } from '../constants/audio'
import type { CharacterCycle } from '../constants/character'
import { ACTION } from '../constants/interaction'
import { SKETCH_SOUNDS } from '../constants/rainSketch'
import { SHOP_TEXT } from '../constants/shop'
import { WATER_KINDS } from '../constants/water'
import type { WorldDebugSource } from '../debug/worldDebugApi'
import type { BagUses } from '../farm/bagViews'
import { treeSeedOptions } from '../farm/seedBag'
import { ForestPlanting } from '../forest/ForestPlanting'
import { ForestSign } from '../forest/ForestSign'
import { FOREST_SOUNDS, ForestWork } from '../forest/ForestWork'
import { MineMouth } from '../forest/MineMouth'
import { MinePin } from '../forest/MinePin'
import type { ActionExtras } from '../interaction/ActionBubbles'
import type { ChosenAction, Interactable } from '../interaction/Interactable'
import { joinForestRoom, type JoinedRoom } from '../net/joinRoom'
import { forestCyclesOf } from '../net/RemoteFarmers'
import { VillagePin } from '../trail/VillagePin'
import type { BagView } from '../ui/BagPanel'
import { layTiledMap, type LaidMap } from './base/layTiledMap'
import { MapScene } from './base/MapScene'
import type { MapChores, MapUi, PlaceName } from './base/mapTypes'
import { OpenAir, type MapAir } from './base/OpenAir'
import type { Seat } from './base/takeSeat'

const wayHomeOf = (map: GameMap) => map.doors.find((door) => door.targetMap === MAP_ID.village)

/**
 * The Morro: everyone's forest, where trees are felled and planted (#320), its sign with the ranking (#321) and the
 * mouth of the mine past the bridge. Its stream is foul, so nobody fishes there.
 */
export class ForestScene extends MapScene {
  /** A Lavra's mouth in the clearing past the bridge: boarded or open. */
  private mouth!: MineMouth
  private work!: ForestWork
  private planting!: ForestPlanting
  private sign!: ForestSign
  /** What the bubbles last opened on. */
  private tapped: Interactable | undefined

  constructor() {
    super(MAP_ID.morro)
  }

  protected override reset(): void {
    this.tapped = undefined
  }

  protected override placeName(): PlaceName {
    return { style: 'morro', name: FOREST_NAME }
  }

  protected override join(): Promise<JoinedRoom> {
    return joinForestRoom()
  }

  protected override lay(): LaidMap {
    const laid = layTiledMap(this, MAP_ID.morro)
    return { ...laid, sideDoor: wayHomeOf(laid.map) }
  }

  protected override dress(): void {
    this.mouth = new MineMouth(this, this.map, this.pieceImages, this.store.doc)
  }

  protected override makeAir(): MapAir {
    return new OpenAir({
      scene: this,
      sky: this.sky!,
      audio: this.audio,
      lighting: this.lighting,
      pieces: this.pieceImages,
      groundLayer: this.groundLayer,
      float: () => undefined,
      water: { kind: WATER_KINDS.foul },
    })
  }

  protected override cyclesOf(): readonly CharacterCycle[] {
    return forestCyclesOf()
  }

  protected override ownSounds(): readonly string[] {
    return [...FOREST_SOUNDS, ...SKETCH_SOUNDS, BOARDED_MOUTH_SOUND]
  }

  protected override playPlace(minute: number): void {
    this.audio.playMusic(musicAt(FOREST_MUSIC, minute))
    this.work.ambience(minute)
  }

  protected override furnish({ room }: Seat): void {
    this.mouth.takeTaps(this.interactions)
    const { store, player, map, pieceImages, interactions, audio, toast, effects, occlusion, walker } = this
    const { feedback, space } = this.feel
    this.work = new ForestWork(
      this,
      room,
      store,
      player,
      map,
      pieceImages,
      this.shadows,
      interactions,
      audio,
      toast,
      this.reporter,
      feedback,
      space,
      effects,
      occlusion,
      new ForestGround(map, this.ground),
      () => this.planting?.groundChanged(),
      this.remote.deeds,
      () => this.calmBand(),
    )
    this.planting = new ForestPlanting({
      scene: this,
      room,
      store,
      player,
      walker,
      collision: map.collision,
      effects,
      occlusion,
      audio,
      toast,
      feedback,
      freeCells: () => this.work.freeCells,
      refusalOf: (cell, sown) => this.work.seedRefusal(cell, sown),
      chores: () => this.queue.chores,
      send: (cell, seedId) => this.work.plant(cell, seedId),
      refused: (refusal) => this.work.refused(refusal),
    })
    const corner = () => this.bag.buttonCorner
    const play = (id: string) => audio.play(id)
    this.sign = new ForestSign(this, room, map, pieceImages, interactions, corner, play, store.doc)
    const home = wayHomeOf(map)
    const mine = map.doors.find((door) => door.targetMap === MAP_ID.mine)
    if (home) this.pins.add(VillagePin, this.footOf(home))
    if (mine) this.pins.add(MinePin, this.footOf(mine))
  }

  protected override chores(): MapChores {
    return { clearing: this.work, ground: this.planting }
  }

  protected override ownUi(): readonly MapUi[] {
    return [this.planting]
  }

  protected override get isHandFull(): boolean {
    return this.planting.isHolding
  }

  protected override get handTop(): number | undefined {
    return this.planting.chipTop
  }

  protected override works(deltaMs: number, isStill: boolean): void {
    this.work.update(deltaMs, isStill)
    this.planting.update(deltaMs, isStill)
  }

  protected override whileAway(): void {
    this.work.hideVisitor()
  }

  protected override tapFirst(tile: Vec2): boolean {
    return this.planting.tap(tile)
  }

  /** The hill goes on past the way in. */
  protected override isOffMap(tile: Vec2): boolean {
    return tile.x < 1
  }

  protected override offer(target: Interactable): Interactable {
    return this.work.actions(target)
  }

  protected override extrasOf(target: Interactable): ActionExtras {
    const [seed, other] = treeSeedOptions(this.store.doc.inventory)
    // One kind of seed leaves nothing to pick: Plantar is that seed already, as on the farm.
    const plant = seed && !other ? { [ACTION.plantTree]: seed } : {}
    return { ...this.mouth.bubbleLook(target.target, this.store.doc), ...plant }
  }

  protected override openBubbles(target: Interactable, at: Vec2): void {
    this.tapped = target
    super.openBubbles(target, at)
  }

  /** A seed joins what he was told; it calls nothing off. */
  protected override chooseFirst(choice: ChosenAction): boolean {
    if (choice.action !== ACTION.plantTree) return false
    this.plantAt(choice)
    return true
  }

  protected override act({ action }: ChosenAction): boolean {
    if (action !== ACTION.forestRanking) return false
    this.readSign()
    return true
  }

  /** Plantar on a free place: at once, or with more than one kind of tree seed in the Bolsa a bubble for each. */
  private plantAt({ tile, seedId }: ChosenAction): void {
    const seeds = treeSeedOptions(this.store.doc.inventory)
    if (!seedId && seeds.length > 1 && this.tapped) {
      this.bubbles.showSeeds(this.tapped, seeds)
      this.audio.play(SOUND.bubbles)
      return
    }
    const chosen = seedId ?? seeds[0]?.seedId
    const cell = { u: Math.floor(tile.x), v: Math.floor(tile.y) }
    this.planting.plantAt(cell, isTreeSeedId(chosen) ? chosen : TREE_SEED.id)
  }

  /** The Bolsa, where the tree seeds are the only ones that can be planted on the hill. */
  protected override bagViews(uses: BagUses): readonly BagView[] {
    return super.bagViews(uses).map((view) => ({
      ...view,
      actionOf: (entry) => {
        const { itemId, pendingLoot } = entry
        return isTreeSeedId(itemId) && !pendingLoot
          ? { label: SHOP_TEXT.plant, run: () => this.holdSeed(itemId) }
          : view.actionOf?.(entry)
      },
    }))
  }

  private holdSeed(seedId: TreeSeedId): void {
    if (this.isConnectionDown) return
    this.bag.close()
    this.bubbles.close()
    this.planting.hold(seedId)
  }

  /** Walks up to the forest sign (#321), then asks for its ranking. */
  private readSign(): void {
    const { piece } = this.sign
    if (!piece) return
    this.walkUp.use(piece, () => {
      this.bag.close()
      this.sign.read()
    })
  }

  protected override refuse({ target }: ChosenAction): void {
    if (this.mouth.isMouthTarget(target)) this.refuseAtMouth()
  }

  protected override doorAnswered(door: MapDoor, reply: TravelReply | null): void {
    if (!reply?.mapId && this.mouth.isMouthDoor(door.name)) this.refuseAtMouth()
    else super.doorAnswered(door, reply)
  }

  private refuseAtMouth(): void {
    this.mouth.refuse(this.store.doc, this.toast, (id) => this.audio.play(id))
  }

  protected override debugParts(): Partial<WorldDebugSource> {
    const sheet = () => this.sign.sheet.made
    return {
      forestRanking: () => {
        const shown = sheet()
        return shown?.isSettled ? { tab: shown.openTabIndex, names: shown.shownNames } : undefined
      },
      forestRankingTab: (index) => sheet()?.tabCentre(index) ?? null,
      forestFreeCells: () => [...this.work.freeCells],
      forestSeedInHand: () => this.planting.isHolding,
      seedDoneButton: () => this.planting.doneButtonCentre,
    }
  }
}
