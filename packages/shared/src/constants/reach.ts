/** How near the farmer must stand to act, shared by the client (walking there) and the server (checking it). */

/** The farmer works a plot from within this distance of its centre, in tiles. */
export const WORK_REACH_TILES = 1.1

/** The farmer uses a piece (well, shipping box) from within this distance of its foot, in tiles. */
export const PIECE_REACH_TILES = 2.5

/**
 * The server's allowance on top of a reach or a walking step: the position it knows arrives up to one network update
 * late, and rounding differs a little between machines. Small enough that acting from afar still fails.
 */
export const POSITION_SLACK_TILES = 0.5

/** The farmer casts into the water from within this distance of the water's edge (a water zone), in tiles. */
export const FISHING_REACH_TILES = 1.5
/** The float lands at most this far from the farmer, in tiles. */
export const FLOAT_REACH_TILES = 2.5
/** The farmer strikes a wild piece (weeds, a tree, a stump) from within this distance of its foot, in tiles. */
export const WILD_REACH_TILES = 1.6

/**
 * Map pieces the farm's actions use (by atlas frame): the well, the shipping box, Tia Lurdinha's seed crate (#135), the
 * mailbox (#289).
 */
export const FARM_PIECE = {
  doghouse: 'casinha-cachorro_quebrada',
  monjolo: 'monjolo_quebrada',
  viveiro: 'viveiro_quebrada',
  forno: 'forno_quebrada',
  well: 'poco',
  shippingBox: 'caixote',
  seedCrate: 'caixote_sementes',
  mailbox: 'caixa-correio',
  /** The Baú beside the farmhouse door (#410). */
  chest: 'bau',
  /** The farmhouse: rain drums on its roof near it (#309). */
  house: 'casa-pedra',
  /** Each piece of the gate out to the trail, where the Bonfim ribbons are tied. */
  gate: 'porteira',
} as const

/** What the farmer uses inside the farmhouse (by atlas frame): the kitchen's stove (#803). */
export const HOUSE_PIECE = { stove: 'fogao' } as const

/** Map zone kinds the rules read: the field's plots, and water one can fish in (a stream). */
export const ZONE_KIND = { plot: 'plot', water: 'agua' } as const

/** Village pieces players use (by atlas frame): the chapel's donation box (#174), the forge and its door's board (#171). */
export const VILLAGE_PIECE = {
  fountain: 'chafariz',
  fair: 'banca-feira',
  donationBox: 'caixa-doacao',
  forge: 'forja',
  fishingShop: 'casa-ana',
  board: 'mural',
} as const

/** A shop board is the mural within this many tiles of its building (#171, #328). */
export const SHOP_BOARD_RADIUS_TILES = 5
