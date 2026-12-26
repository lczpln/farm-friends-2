/** The biome sign shows again for a biome only after this long in another biome's stretch (#337, owner's default). */
export const BIOME_SIGN_REPEAT_AFTER_MS = 5000

/**
 * The corridor's layout in tiles (#337, part 3): it runs along u (north first), the farms' gates on its -v side behind
 * a fence line, the village road off its +v side. The biomes keep the map's order, not its scale.
 */
export const TRAIL_LAYOUT = {
  /** Forest around the walkable trail, about a portrait screen, so the camera never shows the black beyond. */
  borderTiles: 10,
  /** Tiles along the corridor between two gates (or a gate and the village road). */
  gateSpacingTiles: 6,
  /**
   * Lots kept behind the closed fence at the south end of every biome's stretch, for farms made while the trail is open
   * (Lucas 2026-12-23: the new gate is raised there before everyone's eyes, and nothing else moves).
   */
  reservedLots: 3,
  /** A biome's stretch is never shorter than this, so even an empty one shows its ground, pieces and name. */
  minStretchTiles: 10,
  /** Room at both ends of the corridor before the forest closes it. */
  endTiles: 3,
  /** Grass between the gates' fence line and the corridor (each gate's path crosses it). */
  spurTiles: 3,
  /** Where a farm's stall stands (#756), from the first cell of its gate: on the grass left of the gate's path. */
  stallOffset: { u: -1.6, v: 1.6 },
  /** Where the player's own FAZENDA sign stands, from the first cell of their gate: behind the fence, right of it. */
  farmSignOffset: { u: 3.6, v: -0.1 },
  /** The corridor and the gate paths are this many cells wide (the double gate is two). */
  laneTiles: 2,
  /**
   * The village road's open stretch from the corridor; it then runs on through the forest border to the map's edge,
   * where its door into Vila do Sino is (as the farm gate sits on its map's edge).
   */
  roadTiles: 6,
  /** Fence runs along the gates' line: one `cerca-curta` covers this many tiles (52 art units). */
  fenceRunTiles: 1.15,
  /** Forest trees stand on a jittered grid this many tiles apart. */
  treeSpacingTiles: 2.4,
  /** Trees keep this far from walkable ground behind it (-u, -v sides): their crowns rise away from it. */
  treeClearBackTiles: 1.5,
  /**
   * Trees keep this far from walkable ground in front of it (+u, +v sides): they draw over it, and a crown closer
   * than this hides the farmer on the path.
   */
  treeClearFrontTiles: 4,
} as const

/** Names in the trail map: doors, spawns and zones the server and the client read (#337). */
export const TRAIL_MAP = {
  /** The door at the village road's end, into Vila do Sino. */
  villageDoor: 'vila',
  /**
   * A farm's gate: `gateDoorPrefix` + the farm's name. The map is everyone's, so what the door does depends on who
   * stands at it (#671): its owner goes home, a friend goes in to visit, and anyone else is only offered a friend
   * request, the server refuses going in (Lucas 2026-12-18).
   */
  gateDoorPrefix: 'portao:',
  /** Out of one's own gate: the farm's door names it, and the trail's room reads it as the front of that gate. */
  fromFarmSpawn: 'da-fazenda',
  /** Where a farmer stands coming back from the village. */
  fromVillageSpawn: 'da-vila',
  /** In front of a farm's gate: `fromGateSpawnPrefix` + the farm's name. */
  fromGateSpawnPrefix: 'de:',
  /** Where a farm's stall stands, a named point: `stallSpotPrefix` + the farm's name (#756). */
  stallSpotPrefix: 'banca:',
  /** A biome's stretch: a zone of this kind named by the biome (the hanging sign reads it). */
  biomeZoneKind: 'bioma',
} as const

/** What stands in each biome's forest and on its grass (atelier pieces): the ends read as somewhere else (#337). */
export const TRAIL_BIOME_PIECES = {
  serra: {
    forest: ['pinheiro', 'pinheiro', 'rocha_grande', 'pinheiro', 'rochedo'],
    grass: ['pedrinhas_trio', 'tufo_capim'],
  },
  campo: {
    forest: ['arbusto', 'arvore', 'arbusto', 'arvore_alta'],
    grass: ['florzinhas_m', 'florzinhas_g', 'tufo_flor'],
  },
  rio: { forest: ['arvore', 'arvore_alta', 'arbusto', 'arvore'], grass: ['tufo_capim', 'mato'] },
  mata: { forest: ['arvore_larga', 'arvore_alta', 'arvore', 'arvore_larga'], grass: ['mato', 'tufo_capim'] },
} as const

/** The pieces of a gate and of the village road (#337). */
export const TRAIL_PIECE = {
  gate: 'porteira',
  farmSign: 'placa-fazenda',
  mailbox: 'caixa-correio',
  stall: 'banca-porteira',
  fence: 'cerca-curta',
  villageSign: 'placa-vila-trilha',
} as const

/** One grass piece in this many walkable grass cells, picked by cell noise (out of 1000). */
export const TRAIL_GRASS_PIECE_PER_MILLE = 90
