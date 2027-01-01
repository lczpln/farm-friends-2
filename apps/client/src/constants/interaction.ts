import { ORCHARD } from '@ff2/shared'
import { FENCE_TARGET } from './fence'
import {
  atDensity,
  CHAMPIONSHIP_TROPHY,
  FARM_PIECE,
  YARD_TOUCH_DECORATIONS,
  MINE_CART_PIECE,
  REPAIR_IDS,
  TRAIL_PIECE,
  TREE_SEED,
  VILLAGE_PIECE,
  WILD_SHEETS,
  WILD_TOOL,
  ZONE_KIND,
  type WildTool,
} from '@ff2/shared'

/**
 * What the player can do with things on the map. Tapping a thing that has actions opens action bubbles beside it:
 * one bubble for one action, an arc for several. Provisional set until M2 gives actions their rules; bubble art
 * will come from asset-atelier's UI kit.
 */
export const ACTION = {
  walk: 'walk',
  feed: 'feed',
  /** Something into a machine of `PROCESSORS`, and what it made out of it: each bubble brings its own icon. */
  fillMachine: 'fill-machine',
  emptyMachine: 'empty-machine',
  grind: 'grind',
  milk: 'milk',
  egg: 'egg',
  silo: 'silo',
  workbench: 'workbench',
  takeMachine: 'take-machine',
  move: 'move',
  storeDecoration: 'store-decoration',
  /** Put a run of the decoration fence back in the Bolsa, alone or with the straight line it is in. */
  storeFence: 'store-fence',
  storeFenceLine: 'store-fence-line',
  till: 'till',
  plant: 'plant',
  /** The last bubble of a full planting arc: turns it to the next seeds (Lucas 2026-12-27). */
  moreSeeds: 'more-seeds',
  water: 'water',
  harvest: 'harvest',
  drawWater: 'draw-water',
  ship: 'ship',
  fish: 'fish',
  /** Cut tall weeds with the foice. */
  cut: 'cut',
  /** Chop a tree, or pull its stump, with the machado. */
  chop: 'chop',
  /** Break a rock with the picareta (Lucas 2026-12-11). */
  mine: 'mine',
  /** Pick up dry twigs or local finds by hand. */
  gather: 'gather',
  talk: 'talk',
  /** Wilso's paid session, once a day (#880). */
  acupuncture: 'acupuncture',
  tip: 'tip',
  forecast: 'forecast',
  /** Ana's fishing championship (#930): her trophy bubble, with no caption (Lucas). */
  championship: 'championship',
  fishingShop: 'fishing-shop',
  /** Sell harvests on the spot at Tia Lurdinha's stall. */
  stallSell: 'stall-sell',
  /** Buy animals and ready feed at Patricia’s stall. */
  animalShop: 'animal-shop',
  /** Buy seeds at Tia Lurdinha's stall by day. */
  stallSeeds: 'stall-seeds',
  /** Take a tool up a tier at Dona Cida's forge by day (#170). */
  forge: 'forge',
  /** Order a tool's next tier on the board at the forge door, any hour; it comes in the mailbox at 05:00 (#171). */
  fishingOrder: 'fishing-order',
  forgeOrder: 'forge-order',
  /** Order a repair from Tio Cedinho at the carpentry by day (#273). */
  repairs: 'repairs',
  /** Buy seeds at Tia Lurdinha's crate by the farm gate, any hour (#135). */
  crateBuy: 'crate-buy',
  /** Go through a door to another map (the farm gate and the village's lead out to the trail, #337). */
  travel: 'travel',
  enter: 'enter',
  knock: 'knock',
  decorate: 'decorate',
  sleep: 'sleep',
  wake: 'wake',
  /** The kitchen's stove (#803): its recipe book and its queue. */
  cook: 'cook',
  /** Takes the dishes that are ready off the stove, or out of the yard's oven. */
  takeDishes: 'take-dishes',
  /** A visitor at a friend's gate goes back out to the trail (#168, #337). */
  goHome: 'go-home',
  /** A friend's gate on the trail: go in to visit their farm (#337). */
  visit: 'visit',
  /** The gate on the trail of a neighbour who is no friend: only ask to be friends (Lucas 2026-12-18, #337). */
  befriend: 'befriend',
  /** A neighbour already asked, who has not answered yet. */
  friendWaiting: 'friend-waiting',
  /** Pay the garden sign by the gate: the fence grows a step (#139). */
  growGarden: 'grow-garden',
  /** Pay the Baú's next step beside it (#409). */
  growChest: 'grow-chest',
  /** Open the newest unread letter in the mailbox (#289). */
  openGift: 'open-gift',
  readLetter: 'read-letter',
  /** The inbox and archive, even while mail is waiting (#437). */
  letters: 'letters',
  /** Open the Baú beside the house: the Bolsa and the Baú as two tabs (#410). */
  chest: 'chest',
  /** Give réis at the chapel's donation box in the village (#174). */
  donate: 'donate',
  /** Read the order board on the village mural (#194). */
  orders: 'orders',
  fair: 'fair',
  /** A visiting friend takes a unit from a ripe plot (#191). */
  steal: 'steal',
  /** A visiting friend throws good luck powder on a plant still growing (#359). */
  wishLuck: 'wish-luck',
  /** Plant a tree seed from the Bolsa on free grass (#150): it paints like Plantar. */
  plantTree: 'plant-tree',
  /** Down the open stair of a mine floor to the next (#183). */
  descend: 'descend',
  /** Ride the mine cart to a floor it stops at that the player reached (#184): one bubble per stop. */
  cart: 'cart',
  /** A broken piece of the farm (#272): its paper says what it is, what mending it costs and who mends it. */
  nameDog: 'name-dog',
  petDog: 'pet-dog',
  repairInfo: 'repair-info',
  /** Read the forest sign at the Morro's entrance: who planted and who felled (#321). */
  forestRanking: 'forest-ranking',
  /** Open the stall before a farm's gate on the trail: to sell at one's own, to buy at anybody else's (#756). */
  gateStall: 'gate-stall',
  /** Take a thing out of what the farmer was told to do (Lucas 2026-12-25). */
  dropChore: 'drop-chore',
  /** Get on one's horse, and off it (#888). */
  mount: 'mount',
  dismount: 'dismount',
  /** Guilherme's horses, by day: to buy, to bring out or to leave with him. */
  stable: 'stable',
  /** The arc of stickers for one's own farmer, and one of them (Lucas 2026-12-30). */
  react: 'react',
  sendReaction: 'send-reaction',
} as const
export type ActionId = (typeof ACTION)[keyof typeof ACTION]

/** The action that clears a wild thing: by hand when it needs no tool, else its tool's. */
function wildActionOf(tool: WildTool | null): ActionId {
  if (tool === null) return ACTION.gather
  if (tool === WILD_TOOL.foice) return ACTION.cut
  return tool === WILD_TOOL.picareta ? ACTION.mine : ACTION.chop
}

/** Wild map frames and the action that clears each (shared WILD_SHEETS: weeds, trees, stumps, twigs, rocks). */
const WILD_TARGETS: readonly (readonly [string, ActionId])[] = [...WILD_SHEETS].map(([frame, sheet]) => [
  frame,
  wildActionOf(sheet.tool),
])

/** Zone kinds the client acts on (shared: the server checks them too). */
export { ZONE_KIND }

/**
 * Actions by target: `zone:<zone kind>` or `piece:<atelier piece id>`. Every bubble list starts with "walk there"
 * (Lucas: a tap never walks by itself; on empty ground "walk" is the only bubble).
 */
/** The garden sign's target: not `piece:placa`, which other maps may stand anywhere (#139). */
export const GARDEN_SIGN_TARGET = 'garden-sign'
/** The board at Dona Cida's door: a `mural` told apart by standing by the forge (shared `forgeBoardOf`, #171). */
export const FORGE_BOARD_TARGET = 'forge-board'
export const FISHING_BOARD_TARGET = 'fishing-board'
/** A rock of the day in the mine (#181): "Quebrar" (the map's own outcrops are the cave's walls, never broken). */
export const MINE_ROCK_TARGET = 'mine-rock'
/** The floor's passage rock (#183): "Quebrar", everyone's blows together. */
export const MINE_PASSAGE_TARGET = 'mine-passage'
/** The open stair where the passage rock stood (#183): "Descer". */
export const MINE_STAIR_TARGET = 'mine-stair'
/** The player's own farmer: the arc of stickers. */
export const FARMER_TARGET = 'farmer'
/** The mine cart on a floor (#184): its arc lists the stops the player reached. */
export const MINE_CART_TARGET = `piece:${MINE_CART_PIECE}`
/** A broken repair piece on the farm (#272): `repair:<repair id>`, one target per repair. */
export const REPAIR_TARGET_PREFIX = 'repair:'
/** The village's own mural, where the day's orders hang (shared `orderBoardOf`, #194). */
export const ORDER_BOARD_TARGET = 'order-board'
/** The forest sign at the Morro's entrance (#321): "Ver" opens the ranking. */
export const FOREST_SIGN_TARGET = 'forest-sign'
/** A farm's stall on the trail (#756). */
export const GATE_STALL_TARGET = `piece:${TRAIL_PIECE.stall}`

/** How much higher the bubbles of what is tied to the gate open, so the arc leaves in sight which one was tapped. */
export const TIED_BUBBLE_LIFT_PX = atDensity(10)

/**
 * Pieces whose bubbles open this much higher than the usual arc over their top: the garden sign is short, so the arc
 * and the price line under it would cover its board and the selection rim (critic, #139).
 */
export const BUBBLE_EXTRA_LIFT: Readonly<Partial<Record<string, number>>> = {
  [GARDEN_SIGN_TARGET]: atDensity(32),
  // Four bubbles (#409): the arc clears the chest.
  [`piece:${FARM_PIECE.chest}`]: atDensity(16),
  // A hand-sized find stays visible below the arc, including the selected outline.
  ...Object.fromEntries(
    WILD_TARGETS.filter(([, action]) => action === ACTION.gather).map(([frame]) => ['piece:' + frame, atDensity(18)]),
  ),
}

export const ACTIONS_BY_TARGET: Readonly<Record<string, readonly ActionId[]>> = {
  [`zone:${ZONE_KIND.plot}`]: [ACTION.harvest, ACTION.till, ACTION.plant, ACTION.water],
  ...Object.fromEntries(YARD_TOUCH_DECORATIONS.map((id) => ['piece:' + id, [ACTION.decorate]])),
  'piece:poco': [ACTION.drawWater],
  [MINE_ROCK_TARGET]: [ACTION.mine],
  [MINE_PASSAGE_TARGET]: [ACTION.mine],
  [MINE_STAIR_TARGET]: [ACTION.descend],
  [MINE_CART_TARGET]: [ACTION.cart],
  /** The shipping box (Lucas, 2026-12-06): harvests left here are collected and paid at midnight. */
  'piece:caixote': [ACTION.ship],
  /** Tia Lurdinha's seed crate by the gate (#135): seeds at any hour. */
  'piece:caixote_sementes': [ACTION.crateBuy],
  /** The mailbox by the house (#289): "Ler" with exactly one unread letter, else "Cartas" (FarmTouch keeps the one that fits). */
  'piece:caixa-correio': [ACTION.openGift, ACTION.readLetter, ACTION.letters],
  /** The Baú beside the farmhouse door (#410): the owner's own, and its next step (#409); a visitor sees its bubble locked. */
  [`piece:${FARM_PIECE.chest}`]: [ACTION.chest, ACTION.growChest],
  /** The garden sign by the gate (#139): tapped like any thing, its bubble pays the fence's next step. */
  [GARDEN_SIGN_TARGET]: [ACTION.growGarden],
  /** The board at the forge door (#171): orders at any hour. */
  [FISHING_BOARD_TARGET]: [ACTION.fishingOrder],
  [FORGE_BOARD_TARGET]: [ACTION.forgeOrder],
  [ORDER_BOARD_TARGET]: [ACTION.orders],
  [FENCE_TARGET]: [ACTION.storeFence, ACTION.storeFenceLine],
  [FOREST_SIGN_TARGET]: [ACTION.forestRanking],
  [GATE_STALL_TARGET]: [ACTION.gateStall],
  /** Tio Cedinho's repairs on the farm (#272): one bubble, the piece's paper. */
  ...Object.fromEntries(REPAIR_IDS.map((repair) => [`${REPAIR_TARGET_PREFIX}${repair}`, [ACTION.repairInfo]])),
  /** The farm's water (M6, a stream on rio farms): the biome's home fishing spot. */
  [`zone:${ZONE_KIND.water}`]: [ACTION.fish],
  /** The chapel's donation box in the village (#174): any hour. */
  [`piece:${VILLAGE_PIECE.donationBox}`]: [ACTION.donate],
  [`piece:${VILLAGE_PIECE.fair}`]: [ACTION.fair],
  /** Wild things (Lucas 2026-12-10): weeds with the foice, trees and stumps with the machado, rocks with the picareta. */
  ...Object.fromEntries(ORCHARD.map((t) => ['piece:' + t.tree, [ACTION.gather]])),
  ...Object.fromEntries(WILD_TARGETS.map(([frame, action]) => [`piece:${frame}`, [action]])),
}
/** Action names shown to the player (pt-BR). */
export const ACTION_LABELS: Readonly<Record<ActionId, string>> = {
  walk: 'Andar',
  feed: 'Alimentar',
  'fill-machine': 'Usar',
  'empty-machine': 'Pegar',
  grind: 'Moer',
  milk: 'Ordenhar',
  egg: 'Pegar',
  silo: 'Guardar',
  workbench: 'Construir',
  'take-machine': 'Pegar',
  move: 'Mover',
  'store-decoration': 'Guardar',
  'store-fence': 'Guardar só esta',
  'store-fence-line': 'Guardar a linha',
  till: 'Arar',
  plant: 'Plantar',
  'more-seeds': 'Mais sementes',
  water: 'Regar',
  harvest: 'Colher',
  'draw-water': 'Tirar água',
  ship: 'Vender',
  fish: 'Pescar',
  cut: 'Roçar',
  chop: 'Cortar',
  mine: 'Quebrar',
  gather: 'Catar',
  talk: 'Conversar',
  acupuncture: 'Acupuntura',
  tip: 'Dica',
  forecast: 'Como vai o tempo?',
  championship: 'Campeonato',
  'fishing-shop': 'Loja',
  'stall-sell': 'Vender',
  'animal-shop': 'Comprar',
  'stall-seeds': 'Comprar',
  forge: 'Ferramentas',
  'forge-order': 'Encomendar',
  'fishing-order': 'Encomendar',
  repairs: 'Consertos',
  'crate-buy': 'Comprar',
  travel: 'Ir',
  enter: 'Entrar',
  knock: 'Bater',
  decorate: 'Usar',
  sleep: 'Dormir',
  wake: 'Acordar',
  cook: 'Cozinhar',
  'take-dishes': 'Retirar',
  'go-home': 'Voltar',
  visit: 'Visitar',
  befriend: 'Adicionar',
  'friend-waiting': 'Pedido enviado',
  'grow-garden': 'Aumentar',
  'grow-chest': 'Aumentar',
  'open-gift': 'Abrir',
  'read-letter': 'Ler',
  letters: 'Cartas',
  chest: 'Abrir',
  donate: 'Doar',
  orders: 'Encomendas',
  fair: 'Feira',
  steal: 'Pegar',
  'wish-luck': 'Jogar pozinho',
  'plant-tree': 'Plantar',
  descend: 'Descer',
  cart: 'Caçamba',
  'name-dog': 'Dar nome',
  'pet-dog': 'Fazer carinho',
  'repair-info': 'Ver',
  'forest-ranking': 'Ver',
  'gate-stall': 'Banca',
  'drop-chore': 'Tirar da fila',
  mount: 'Montar',
  dismount: 'Desmontar',
  stable: 'Cavalos',
  react: 'Reagir',
  'send-reaction': 'Reagir',
}

/**
 * Actions that paint tiles (way 3): drag from their bubble over tiles, or tap the bubble to hold the tool until
 * "Pronto". Planting paints too, from a seed of its arc.
 */
export const PAINT_ACTIONS: ReadonlySet<ActionId> = new Set([
  ACTION.till,
  ACTION.water,
  ACTION.harvest,
  ACTION.plant,
  ACTION.plantTree,
])

/** Atelier icons (icones/icones.json) drawn on each action's bubble. */
export const ACTION_ICONS: Readonly<Record<ActionId, string>> = {
  walk: 'andar',
  feed: 'racao',
  'fill-machine': 'prensa',
  'empty-machine': 'guardar',
  grind: 'moedor',
  milk: 'leite-vaca',
  egg: 'ovo',
  silo: 'guardar',
  workbench: 'desbloqueio-bancada',
  'take-machine': 'guardar',
  move: 'mover',
  'store-decoration': 'guardar',
  'store-fence': 'guardar',
  'store-fence-line': 'guardar',
  till: 'enxada',
  plant: 'semente',
  'more-seeds': 'girar-esquerda',
  water: 'regador',
  harvest: 'cesta',
  'draw-water': 'balde-agua',
  ship: 'moeda',
  fish: 'ferramenta-vara',
  cut: 'foice',
  chop: 'machado',
  mine: 'ferramenta-picareta',
  gather: 'mao-catar',
  talk: 'conversar',
  acupuncture: 'acupuntura',
  tip: 'ferramenta-vara',
  forecast: 'nublado-dia',
  championship: CHAMPIONSHIP_TROPHY,
  'fishing-shop': 'moeda',
  'stall-sell': 'moeda',
  'animal-shop': 'moeda',
  'stall-seeds': 'semente',
  forge: 'barra-cobre',
  // The forge's own bar, so the board reads as hers beside the village mural's and the mailbox's papers (critic).
  'forge-order': 'barra-cobre',
  'fishing-order': 'ferramenta-vara',
  // A plank of the carpentry's own wood (#273).
  repairs: 'tabua',
  'crate-buy': 'semente',
  travel: 'mapa',
  enter: 'porta',
  knock: 'mao',
  decorate: 'mao',
  sleep: 'lua',
  wake: 'olho',
  cook: 'desbloqueio-cozinha',
  'take-dishes': 'mao',
  'go-home': 'casa',
  // A friend's gate offers a visit, any other neighbour's a friend request.
  visit: 'seta-direita',
  befriend: 'amigos',
  'friend-waiting': 'amigos',
  'grow-garden': 'cerca',
  'grow-chest': 'bau-maior',
  'open-gift': 'presente',
  'read-letter': 'carta',
  letters: 'carta',
  chest: 'bau',
  donate: 'moeda',
  orders: 'carta',
  fair: 'barraquinha',
  steal: 'mao-pegar',
  'wish-luck': 'pozinho-sorte',
  'plant-tree': TREE_SEED.id,
  // The way down shows the same map as every other way out.
  descend: 'mapa',
  // The mine seal: a mouth with rails running out of it.
  cart: 'cacamba',
  // Each piece shows its own icon on the bubble (carpentry's REPAIR_ICON); this one is never seen there.
  'name-dog': 'cachorro-latido',
  'pet-dog': 'coracao',
  'repair-info': 'cerca',
  'forest-ranking': 'olho',
  'gate-stall': 'barraquinha',
  'drop-chore': 'fechar',
  mount: 'sela',
  dismount: 'desmontar',
  stable: 'cavalo',
  react: 'reagir',
  // Each sticker's bubble shows its own icon (`constants/reactions`).
  'send-reaction': 'reagir',
}
const BROWN_INK = 0x7d5d4b
/** Icons drawn in another colour than their own: the X and the turning arrow are white, faint on the paper (critic). */
export const BUBBLE_ICON_TINTS: Partial<Record<ActionId, number>> = {
  'drop-chore': BROWN_INK,
  'more-seeds': BROWN_INK,
}
/** The places of the planting arc. With more kinds of seed than that, the last place turns the arc to the next ones. */
export const SEED_ARC_PLACES = 6
/** Two taps on the same ripe plot within this long harvest it (interface doc). */
export const DOUBLE_TAP_MS = 350

/** The farmer works a marked tile from this close (shared: the server checks the reach), then takes this long. */
export { WORK_REACH_TILES } from '@ff2/shared'
/**
 * The farmer walks this close to a marked tile before working it (tiles from its centre): nearer than the server's
 * reach, so the tool lands in the cell and the farmer works from its edge (critique 01, round 2).
 */
export const WORK_STAND_TILES = 0.75
export const WORK_DURATION_MS = 400
/**
 * When, in the work, the action lands (ms from the start): the frame of the cycle's event in art/characters (arar
 * "hit" at frame 3, regar "pour" at 2, plantar "drop" at 3, colher "pull" at 3), summed from the cycle's durations.
 * The farm rule is applied and its effect played there, so the ground changes on the blow. Checked against the
 * exported sheet by workTiming.test.ts.
 */
export const WORK_IMPACT_MS: Readonly<Partial<Record<ActionId, number>>> = {
  till: 240,
  water: 120,
  plant: 210,
  harvest: 190,
  /** A tree seed goes in with the same plantar cycle as a crop's (#150). */
  'plant-tree': 210,
}
/** Marked tiles waiting for the farmer, at most (a fixed pool of markers). */
export const MAX_WORK_MARKS = 64
/**
 * Marks on cells waiting for the farmer (critique 01, item 3): each a pixel diamond with a paper-light line and a
 * dark contour, inset so marks on neighbouring cells stay apart. Waiting marks pulse softly (a ripple across the
 * field), the cell being worked shows stronger, and a finished cell's mark swells and fades.
 */
export const WORK_MARK_KEY = 'work-mark'
export const WORK_MARK_CURRENT_KEY = 'work-mark-current'
/** Rows of the mark, in px of the tile (2:1 diamond): clear inset, dark contour, light line. */
export const WORK_MARK_SHAPE = { inset: atDensity(1), contour: atDensity(0.5), line: atDensity(1) } as const
export const WORK_MARK_COLOURS = { line: 0xf6ead0, contour: 0x30140f, fill: 0xf6ead0 } as const
/** Opacity of the contour and of the inside, for a waiting mark and for the one being worked. */
export const WORK_MARK_ALPHA = { contour: 0.7, fill: 0.16, currentFill: 0.38 } as const
/** Waiting marks pulse between these opacities, once per period; the phase shifts along the field's diagonal. */
export const WORK_MARK_PULSE = { low: 0.62, high: 1, periodMs: 1200, phasePerCell: 0.5 } as const
/** A finished cell's mark swells to this scale while it fades. */
export const WORK_MARK_DONE = { scale: 1.25, durationMs: 240 } as const
/** Done marks fading at once, at most (a small pool). */
export const WORK_MARK_DONE_POOL = 8
/** A refused cell's mark shakes sideways and disappears (same swing shape as LEVEL_UP.shake). */
export const WORK_MARK_REFUSED = { px: atDensity(1), swings: 3, ms: 180 } as const
/** A cell refused for no energy shakes wider and fades out over its last 100 ms (#293). */
export const WORK_MARK_NO_ENERGY = { px: atDensity(3), swings: 3, ms: 220, fadeMs: 100 } as const

/** The target of a tap inside a door's area: `door:<door name>`. */
export const DOOR_TARGET_PREFIX = 'door:'

/** The target of a tap on ground with nothing to act on. */
export const GROUND_TARGET = 'ground'

/** The target of a tap on the number over plots that wait their turn (farm/ChoreTaps). */
export const CHORE_TARGET = 'chore'

/** Bubble layout, in art px (designed at density 1). A bubble is about 2 cm across on a phone at the default zoom. */
export const BUBBLE_RADIUS = atDensity(11)
/** Distance from the thing's anchor to the bubbles' centres. */
export const BUBBLE_ARC_RADIUS = atDensity(36)
/**
 * Paper drawn in code (Lucas: bubbles are paper), until the paper texture comes from atelier: the ramp of atelier's
 * peach parchment (the Bolsa, the menu, the dialogue box; critique 06), lit from the upper left, a tone outline and
 * a few fibres.
 */
export const BUBBLE_PAPER_COLOURS = {
  outline: 0x30140f,
  paper: 0xf9d2ab,
  light: 0xfde3c6,
  shade: 0xefc69b,
  fibre: 0xe5b27b,
} as const
/** Fibre specks on the paper: one every this many pixels, placed by a fixed hash so every bubble matches. */
export const BUBBLE_PAPER_FIBRE_SPACING = atDensity(7)
/** Angle between neighbouring bubbles of an arc (radians); the arc is centred straight above the anchor. */
export const BUBBLE_ARC_STEP = Math.PI / 5
/** How much a full seed arc rises when the screen's edge pushes it off its plot. */
export const BUBBLE_ARC_EDGE_LIFT = atDensity(6)
/** A list of rows (#649): each row's size, the step between rows, the walk disc's distance left of them, the icon's
 *  inset and the gap to the text. */
export const BUBBLE_LIST = {
  width: atDensity(68),
  height: atDensity(16),
  rowStep: atDensity(18),
  walkOffset: atDensity(48),
  iconX: atDensity(10),
  iconHalf: atDensity(4),
  textGap: atDensity(3),
} as const
/**
 * The cart bubble turning into its list and back (#649, Lucas 2026-12-23): the rows fly out of the bubble one after
 * another and overshoot into place; a tap outside sucks them back and the bubble pops up again.
 */
export const BUBBLE_MORPH = { openMs: 240, staggerMs: 40, foldMs: 140, fromScale: 0.6, ease: 'Back.easeOut' } as const
/** The planting arc turning like a wheel to its next seeds: the old ones ride out, then the new ones ride in. */
export const BUBBLE_WHEEL = {
  outMs: 150,
  outEase: 'Quad.easeIn',
  inMs: 280,
  inEase: 'Cubic.easeOut',
  /** The bubble that turns it is pressed in this much as it is tapped. */
  press: { scale: 0.86, ms: 90 },
} as const
/** Bubbles keep this far inside the screen's edge (art px); the HUD bar takes the top. */
export const BUBBLE_SCREEN_MARGIN_PX = atDensity(2)
/** A bubble's count sits at its lower right, this far from the centre. */
const BUBBLE_COUNT_AT = { x: atDensity(5), y: atDensity(5) } as const
/** On the bag of the storing bubbles: whole on its front, as only the count tells the two apart (critic). */
const COUNT_ON_BAG = { x: 0, y: atDensity(3) } as const
const COUNT_AT_BY_ACTION: Partial<Record<ActionId, { readonly x: number; readonly y: number }>> = {
  [ACTION.storeFence]: COUNT_ON_BAG,
  [ACTION.storeFenceLine]: COUNT_ON_BAG,
}
export const countAtOf = (action: ActionId) => COUNT_AT_BY_ACTION[action] ?? BUBBLE_COUNT_AT
/**
 * A line under a bubble (#139, Lucas 2026-12-16: the normal bubble carries it, no other kind of bubble): the price with
 * a coin, or the Nível still missing, on a parchment tag.
 */
export const BUBBLE_CAPTION = {
  gap: atDensity(2),
  padX: atDensity(3),
  padY: atDensity(2),
  coinGap: atDensity(2),
  leadGap: atDensity(1),
  durationScale: 0.5,
  lockIcon: 'cadeado',
  lockScale: 0.62,
  warnColour: 0x9d301e,
}
/** Ground and zone bubbles open this far above the tapped point, so they clear a character standing there. */
export const GROUND_BUBBLE_LIFT_PX = atDensity(18)
/** The keyboard action key opens the bubbles of the nearest thing within this many tiles. */
export const KEYBOARD_REACH_TILES = 1.5

/**
 * Bubbles answer like the rest of the loop (Lucas, 2026-12-10): they spring up in place one after another (scale
 * with an overshoot), the chosen one bursts into paper specks, the others shrink away.
 */
export const BUBBLE_FEEL = {
  inMs: 260,
  staggerMs: 40,
  fromScale: 0.3,
  inEase: 'Back.easeOut',
  outMs: 90,
  outScale: 0.4,
  popScale: 1.4,
  popMs: 130,
  specks: 6,
  speckSize: atDensity(2),
  speckReach: atDensity(10),
  speckMs: 220,
  /** The darker paper tones, so the specks read against the light bubble and the ground (critic, PR 63). */
  speckColours: [BUBBLE_PAPER_COLOURS.shade, BUBBLE_PAPER_COLOURS.fibre, BUBBLE_PAPER_COLOURS.outline],
} as const

/**
 * A bubble that cannot be chosen now (Plantar with no seed in the bag, #312) opens greyed out in its usual place:
 * darker paper, its icon without colour and faint, its count faint. A tap squashes it, springs it back and shakes it
 * sideways (the "Sem energia" bar's swing, #293): no specks, which stay the sign that a tap worked.
 */
/** A risky action's bubble (Pegar, #191): its paper blushes brick red so it reads apart from Andar (critic). */
export const BUBBLE_RISKY = { paperTint: 0xf0a088 } as const
export const RISKY_ACTIONS: ReadonlySet<string> = new Set(['steal'])

export const BUBBLE_EMPTY = {
  paperTint: 0xb4a090,
  iconSaturate: -1,
  iconAlpha: 0.45,
  countAlpha: 0.6,
  squash: { scaleX: 1.12, scaleY: 0.85, ms: 80 },
  /** Back to its size with a small overshoot, done about 200 ms after the press. */
  settleMs: 120,
  settleEase: 'Back.easeOut',
  shakeDelayMs: 60,
  shake: { px: atDensity(4), swings: 3, ms: 300 },
} as const

/**
 * A bubble a visitor may not use on a friend's farm (#405, Lucas 2026-12-17: "vai parecer apagada... com um sinal de
 * bloqueado"): greyed like an empty one, its icon a little stronger, a padlock on its lower right. A tap gets the soft
 * no: the empty bubble's shake, the denied sound at a lower volume, and one line said once per visit.
 */
export const BUBBLE_LOCKED = {
  iconAlpha: 0.55,
  /**
   * Its paper one step lighter than an empty bubble's, so the grey tool still reads (picareta, machado, foice) against
   * it (critic r1).
   */
  paperTint: 0xd8c3ae,
  /** The padlock's centre from the bubble's centre (screen px, right and down): inside the disc, clear of its rim. */
  badgeOffsetPx: atDensity(5),
  /** On a tap the padlock swings once on its own (degrees each way), over this long. */
  swing: { degrees: 10, ms: 90 },
  deniedVolume: 0.45,
} as const

/**
 * The padlock badge, drawn in code at the game's density (2): one row per string, one art px per letter, until an
 * atelier icon replaces it. A tone outline, the shackle in iron and the body in brass, lit from the upper left.
 */
export const LOCK_BADGE = {
  key: 'bubble-lock',
  rows: [
    '...ooooo...',
    '..olsssmo..',
    '.olo...omo.',
    '.oso...omo.',
    '.oso...omo.',
    'ooooooooooo',
    'oLLbbbbbbdo',
    'oLbbbkbbbdo',
    'oLbbkkkbbdo',
    'obbbbkbbbdo',
    'obbbbkbbbdo',
    'odddddddddo',
    'ooooooooooo',
  ],
  colours: {
    o: 0x30140f,
    l: 0xe8e0cc,
    s: 0xb4ab9a,
    m: 0x6e6458,
    L: 0xf2d27e,
    b: 0xc99a3e,
    d: 0x8a5f22,
    k: 0x30140f,
  },
} as const

/**
 * What a tap opened bubbles on lights up while they are open (Lucas, 2026-12-10): a piece or a crop gets a light
 * rim around its sprite, a cell of ground a light diamond with a dark contour. Both settle in with a small shrink.
 */
export const TAP_OUTLINE = {
  cellKey: 'tap-outline-cell',
  cellShape: { inset: 0, contour: atDensity(0.5), line: atDensity(1) },
  colours: { contour: 0x30140f, line: 0xfff4d8, fill: 0xfff4d8 },
  alpha: { contour: 0.75, line: 1, fill: 0.1 },
  /** The rim around a sprite: copies of it filled with the line colour, this far out in eight directions. */
  rim: atDensity(1),
  rimColour: 0xfff4d8,
  inMs: 160,
  fromScale: 1.15,
} as const

/** What a full Bolsa refused (#410) shakes like an empty bubble: the same refusal everywhere on the farm. */
export const BAG_FULL_SHAKE = BUBBLE_EMPTY.shake
