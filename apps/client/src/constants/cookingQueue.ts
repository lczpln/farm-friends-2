/** The queue of dishes in a place's recipe book (Lucas 2026-12-30), in screen px from the paper's top left. */
export const QUEUE_LIST = {
  /** One row for each place, and one for the places still to buy. */
  firstY: 60,
  pitch: 40,
  middleX: 144,
  width: 288,
  slot: { x: 24, side: 36, key: 'fila-lugar', lockedAlpha: 0.55 },
  line: { width: 284, down: 21, colour: 0xd9b08b },
  rim: { width: 4, colour: 0xe8bf3f },
  textX: 52,
  /** A dish's name over how it is doing; a row with one line has it in its middle. */
  nameUp: 8,
  stateDown: 11,
  freeAlpha: 0.6,
  lockScale: 0.75,
  bar: { width: 100, height: 10, timeX: 160 },
  ready: { sealX: 60, wordX: 75 },
  /** New places pop in one after the other, a knock each. */
  grow: { everyMs: 170, popMs: 200, popFrom: 0.4, semitones: 3 },
} as const

/** The small marks drawn in code: a check on a green seal, a green plus, the bar of a dish that cooks. */
export const QUEUE_MARK = {
  ink: 0x5a3322,
  green: 0x6f9f3c,
  light: 0xa3cc58,
  track: 0xb39a6e,
  check: 0xffffff,
} as const

/** The recipes' tab and the queue's. */
export const COOKING_TAB = { recipes: 0, queue: 1 } as const

/** The icon of the places still to buy: a dish with a plus. */
export const QUEUE_GROWTH_ICON = 'fila-maior'

export const QUEUE_TEXT = {
  title: 'Fila',
  empty: 'Nada no fogo',
  taken: (dishes: number, places: number) => `${dishes} de ${places} ${places === 1 ? 'lugar' : 'lugares'}`,
  count: (dishes: number, places: number) => `${dishes}/${places}`,
  ready: 'Pronto',
  onFire: 'No fogo',
  /** A dish that never meets the fire. */
  beingMade: 'Em preparo',
  waiting: 'Na fila',
  free: 'Lugar livre',
  more: (places: number) => `Mais ${places} lugares`,
  grown: (places: number) => `Fila com ${places} pratos`,
  grow: 'Aumentar',
  add: 'Pôr na fila',
  full: 'Fila cheia',
} as const
