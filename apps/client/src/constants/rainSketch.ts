import { atDensity, TREE_SEED } from '@ff2/shared'
import { SOUND } from './audio'

export const FOREST_VISITOR_KEY = 'personagem_et-bilu'
export const SKETCH_SOUNDS = [SOUND.quill, SOUND.drawWater, SOUND.windChime] as const

/** In the ranking paper's 120 x 166 grid, before density. The little upside-down drop is the only clue. */
const point = (x: number, y: number) => ({ x: atDensity(x), y: atDensity(y) })
export const SKETCH = {
  mark: point(107, 10),
  markRadius: atDensity(13),
  /** A faint handprint on the paper turns up again in fresh earth beside the signature. */
  smudge: point(109, 69),
  stamp: point(110, 118),
  signatureAt: point(90, 124),
  oldInk: 0.34,
  centre: atDensity(60),
  item: point(60, 119),
  hole: point(60, 83),
  sprout: point(60, 75),
  pour: point(42, 60),
  planet: point(60, 42),
  replay: point(60, 147),
  reach: atDensity(20),
  replayWidth: atDensity(54),
  titleY: atDensity(13),
  hintY: atDensity(147),
  stars: [point(16, 36), point(98, 57), point(19, 95), point(99, 30), point(10, 65)],
  icons: {
    night: 'lua',
    drop: 'gota-cheia',
    seed: TREE_SEED.id,
    can: 'ferramenta-regador',
    star: 'estrela',
    moon: 'lua-cheia',
    cloud: 'nublado-dia',
    replay: 'girar-direita',
    hand: 'marca-tres-dedos',
  },
  ink: 0x442a1b,
  hint: 0x53442b,
  dry: 0xe49e56,
  wet: 0x73cecb,
  flashMs: 320,
  hoverMs: 860,
  flightMs: 430,
  pourMs: 360,
  growthMs: 530,
  rainMs: 850,
  tab: { title: 'Rabisco', iconId: 'gota-cheia' },
  signature: 'Bilu',
} as const

export const SKETCH_WORDS = {
  seed: ['Como é que se\nplanta chuva?', 'Leve a semente\naté a cova.'],
  can: ['Nasceu uma muda.\nE a chuva?', 'Leve o regador\naté a muda.'],
  drop: ['Uma gota subiu\npro céu...', 'Mande a gota\npro planeta.'],
  bloom: ['Choveu lá em casa!', 'De novo'],
} as const
