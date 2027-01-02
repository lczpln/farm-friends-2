import {
  BODY_DEED,
  barnSize,
  barnStations,
  cellDeed,
  CELL_DEED,
  COOP_ITEM_ID,
  coopStations,
  FARM_COMMAND,
  madeFrom,
  FARM_PIECE,
  MILK_ITEM_OF,
  MACHINES,
  MONJOLO,
  processorOf,
  recipeFor,
  roomSize,
  THING_DEED,
  vec2,
  WILD_DEED,
  WILD_TOOL,
  WORKBENCH_FRAME,
  wildSheetOf,
  type AreaCell,
  type CommandOutcome,
  type CutResult,
  type Deed,
  type DishId,
  type GameMap,
  type MachineId,
  type OvenProduct,
  type PlayerCommand,
  type PlayerDoc,
  type ThingDeedAction,
  type Vec2,
  type WildDeedAction,
} from '@ff2/shared'

/**
 * Commands with nothing for `deedOf` to tell: only the player's own screen shows them, or the room's state or a path of
 * its own (the line of `castLines`) shows them already. A new command fails to compile until it is here or a case there.
 */
type NothingToSee = (typeof FARM_COMMAND)[
  | 'nameDog'
  | 'ship'
  | 'unship'
  | 'buySeed'
  | 'equipFishingGear'
  | 'cozinhar'
  | 'tirarDoFogao'
  | 'aumentarFilaDoForno'
  | 'aumentarFilaDoFogao'
  | 'cast'
  | 'reel'
  | 'growGarden'
  | 'deitar'
  | 'acordar'
  | 'readNote'
  | 'readThefts'
  | 'claimOrder'
  | 'openJar'
  | 'skipTour'
  | 'mover'
  | 'readBuild'
  | 'bica'
  | 'colocar'
  | 'guardar'
  | 'cercar'
  | 'guardarCerca'
  | 'guardarNoSilo'
  | 'readLetter'
  | 'openGift']

/** A step along both of the ground's axes goes straight down the screen, to whoever is watching (tiles). */
const TO_THE_VIEWER = 1

/** The farm as the command finds it. */
export interface DeedScene {
  doc: PlayerDoc
  /** The yard or the building they are in, with what stands there. */
  map: GameMap
  /** Where the farmer stands (tiles). */
  standsAt: Vec2
  /** Where a wild thing is worked from. */
  workFootOf: (pieceId: number) => Vec2 | undefined
}

/** What the others see once the command is done; undefined when there is nothing to see. */
type Told = (outcome: CommandOutcome) => Deed | undefined

/**
 * What the others on the farm see of an owner's command (Lucas 2026-12-26), read before it runs: a thing that breaks or
 * a cheese that leaves the press is gone from the doc afterwards.
 */
export function deedOf(command: PlayerCommand, scene: DeedScene): Told | undefined {
  const { doc, map } = scene
  switch (command.type) {
    case FARM_COMMAND.till:
    case FARM_COMMAND.water:
    case FARM_COMMAND.plant:
      return ({ worked }) => cellDeed(CELL_DEED[command.type], isSome(worked) ? worked : [cellOf(command)])
    case FARM_COMMAND.harvest:
      return ({ harvest }) => ({ ...cellDeed(CELL_DEED.harvest, [cellOf(command)]), itemId: harvest?.itemId })
    case FARM_COMMAND.plantTree:
      return ({ planted }) => cellDeed(CELL_DEED.plantTree, [cellOf(command)], planted)
    case FARM_COMMAND.cut: {
      const at = scene.workFootOf(command.pieceId)
      return at && (({ cut }) => cut && cutDeed(cut, at))
    }
    case FARM_COMMAND.refill:
      return pieceDeed(THING_DEED.refill, pieceNamed(map, FARM_PIECE.well))
    case FARM_COMMAND.guardarNoBau:
    case FARM_COMMAND.pegarDoBau:
    case FARM_COMMAND.guardarIguais:
    case FARM_COMMAND.aumentarBau:
      return pieceDeed(THING_DEED.useChest, pieceNamed(map, FARM_PIECE.chest))
    case FARM_COMMAND.moer:
      return pieceDeed(THING_DEED.grind, pieceById(map, command.placed))
    case FARM_COMMAND.porNaMaquina:
      return pieceDeed(THING_DEED.fillMachine, pieceById(map, command.placed), command.itemId)
    case FARM_COMMAND.pegarDaMaquina:
      return pieceDeed(
        THING_DEED.emptyMachine,
        pieceById(map, command.placed),
        madeFrom(processorOf(doc, command.placed)?.batch?.itemId),
      )
    case FARM_COMMAND.fazerMuda:
      return pieceDeed(THING_DEED.sowNursery, pieceNamed(map, FARM_PIECE.viveiro), command.fruit)
    case FARM_COMMAND.pegarMuda:
      return pieceDeed(THING_DEED.takeSapling, pieceNamed(map, FARM_PIECE.viveiro), command.sapling)
    case FARM_COMMAND.moerMilho:
      return pieceDeed(THING_DEED.millCorn, pieceNamed(map, FARM_PIECE.monjolo), MONJOLO.input)
    case FARM_COMMAND.pegarFuba:
      return pieceDeed(THING_DEED.takeFlour, pieceNamed(map, FARM_PIECE.monjolo), MONJOLO.product)
    case FARM_COMMAND.assar:
      return pieceDeed(THING_DEED.bake, pieceNamed(map, FARM_PIECE.forno), firstInto(command.product))
    case FARM_COMMAND.retirarFornada: {
      const { dishes } = doc.cooking.oven
      // Without one picked, the oldest comes out first.
      const taken = dishes.find(({ startedAt }) => startedAt === command.startedAt) ?? dishes[0]
      return pieceDeed(THING_DEED.takeBatch, pieceNamed(map, FARM_PIECE.forno), taken?.product)
    }
    case FARM_COMMAND.construirMaquina:
      return pieceDeed(THING_DEED.craftMachine, pieceNamed(map, WORKBENCH_FRAME), firstMaterialOf(command.machine))
    case FARM_COMMAND.pegarMaquina:
      return pieceDeed(THING_DEED.takeMachine, pieceNamed(map, WORKBENCH_FRAME), doc.bench?.machine)
    case FARM_COMMAND.comerFornada:
      return () => mealDeed(scene.standsAt, command.product)
    case FARM_COMMAND.alimentar:
      return 'coop' in command.target
        ? henDeed(THING_DEED.feed, scene, command.target.coop)
        : animalDeed(THING_DEED.feed, scene, command.target.barn)
    case FARM_COMMAND.pegarOvo:
      return henDeed(THING_DEED.takeEgg, scene, command.hen, COOP_ITEM_ID.ovo)
    case FARM_COMMAND.ordenhar:
      return animalDeed(THING_DEED.milk, scene, command.animal)
    default:
      command satisfies { type: NothingToSee }
      return undefined
  }
}

/** What the others see as an owner sets about something that takes a while; undefined when there is nothing to do there. */
export function beginningOf(command: PlayerCommand, scene: DeedScene): Deed | undefined {
  if (command.type !== FARM_COMMAND.ordenhar) return undefined
  const animal = scene.doc.barn.animals.find(({ id }) => id === command.animal)
  if (!animal || animal.milk === null) return undefined
  return deedOf(command, scene)?.({ refusal: null })
}

/** What is seen going into the oven: the first thing of the recipe. */
const firstInto = (product: OvenProduct) => recipeFor(product)?.ingredients[0]?.itemId

/** What is seen laid on the workbench: the first material of the machine. */
const firstMaterialOf = (machine: MachineId) => Object.keys(MACHINES[machine].materials)[0]

const isSome = (cells: AreaCell[] | undefined): cells is [AreaCell, ...AreaCell[]] => !!cells?.length
const cellOf = ({ u, v }: AreaCell): AreaCell => ({ u, v })

function cutDeed({ pieceId, stage, felled, standing }: CutResult, at: Vec2): Deed {
  return { action: actionOn(stage), at, pieceId, isLast: felled, stage, standing }
}

function actionOn(stage: string): WildDeedAction {
  const tool = wildSheetOf(stage)?.tool
  if (tool === WILD_TOOL.machado) return WILD_DEED.chop
  if (tool === WILD_TOOL.picareta) return WILD_DEED.mine
  return tool === WILD_TOOL.foice ? WILD_DEED.cut : WILD_DEED.gather
}

const pieceNamed = (map: GameMap, name: string) => map.pieces.find(({ piece }) => piece === name)
const pieceById = (map: GameMap, pieceId: number) => map.pieces.find(({ id }) => id === pieceId)

function pieceDeed(action: ThingDeedAction, piece: GameMap['pieces'][number] | undefined, itemId?: string) {
  return piece && thingDeed(action, piece.position, piece.id, itemId)
}

function henDeed(action: ThingDeedAction, { doc, map }: DeedScene, id: number, itemId?: string): Told | undefined {
  const size = roomSize(map)
  const index = doc.coop.hens.findIndex((hen) => hen.id === id)
  const station = size && coopStations(size)[index]
  return station
    ? thingDeed(action, action === THING_DEED.feed ? station.feeder : station.nest, index, itemId)
    : undefined
}

function animalDeed(action: ThingDeedAction, { doc, map }: DeedScene, id: number): Told | undefined {
  const size = barnSize(map)
  const animal = doc.barn.animals.find((each) => each.id === id)
  const station = size && animal && barnStations(size)[animal.stall]
  if (!station) return undefined
  if (action === THING_DEED.feed) return thingDeed(action, station.feeder, animal.stall)
  return thingDeed(action, station.position, animal.stall, MILK_ITEM_OF[animal.kind])
}

function thingDeed(action: ThingDeedAction, { x, y }: Vec2, pieceId: number, itemId?: string): Told {
  return () => ({ action, at: vec2(x, y), pieceId, ...(itemId && { itemId }) })
}

/** A dish eaten where they stand, on any map, turned to whoever is watching. */
export function mealDeed({ x, y }: Vec2, dish: DishId): Deed {
  return { action: BODY_DEED.eat, at: vec2(x + TO_THE_VIEWER, y + TO_THE_VIEWER), itemId: dish }
}
