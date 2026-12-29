import { EFFECT, type EffectArt } from './effects'

/** Every wind sway loop (atelier stacks `vento-*`) starts so: the weather speeds them up in wind (#304). */
export const WIND_LOOP_PREFIX = 'pilha_vento-'

/**
 * Crops and every plant of WIND_BENDS lean in the wind (Lucas 2026-12-24) in slow waves that cross the ground, each
 * plant shivering a little on its own. Their pictures are moved as they are drawn, so none needs a loop of its own.
 */
export const PLANT_SWAY = {
  /** Wind at which they lean the most (km/h). */
  fullKmh: 30,
  /** Waves a second in calm air, and how many more in full wind. */
  waveHz: 0.24,
  windWaveHz: 0.4,
  /** World px from one crest to the next, across and down the screen. */
  waveLength: { x: 500, y: 188 },
  /** How far the top goes, as a share of the plant's height: in calm air, more in wind, and pushed one way by it. */
  lean: 0.03,
  windLean: 0.05,
  windPush: 0.03,
  /** Share of the movement that is the plant's own shiver, and how much faster than the wave it goes. */
  shiver: 0.25,
  shiverRate: 2.7,
  /** A new wind settles in over about this long. */
  easeMs: 1500,
} as const

/** How a plant with no loop of its own bends (world/windBend). */
export interface WindBend {
  /** What stands still: a pot, a trunk, a stump. Art px above the foot. */
  stillTo: number
  give: WindGive
}

/** How a plant answers the wind, next to a crop of its height: how far it goes and how fast. */
interface WindGive {
  supple: number
  pace: number
}

/** How a plant bends from its still part to its top: 1 is a straight lean, more keeps the low rows closer to upright. */
export const WIND_BEND_CURVE = 1.4

/** The bigger, the less and the slower (critic): weight is read by how long it takes. */
const GIVE = {
  stem: { supple: 2.5, pace: 1 },
  flower: { supple: 1.2, pace: 1 },
  sapling: { supple: 1, pace: 0.85 },
  smallTree: { supple: 0.55, pace: 0.75 },
  bigTree: { supple: 0.2, pace: 0.5 },
} as const satisfies Record<string, WindGive>

/**
 * Plants with no wind sway drawn by atelier, by atlas frame: they bend as they are drawn, with the wind of the hour
 * (Lucas 2026-12-29: every plant moves in the wind). A new plant goes here or in PIECE_LOOPS (world/plantsInWind.test).
 */
export const WIND_BENDS: Readonly<Record<string, WindBend>> = {
  'vaso-de-flor': { stillTo: 14, give: GIVE.flower },
  florzinhas_p: { stillTo: 1, give: GIVE.stem },
  florzinhas_m: { stillTo: 1, give: GIVE.stem },
  florzinhas_g: { stillTo: 1, give: GIVE.stem },
  // The Brejo's bank, whose pictures the tide cuts: a cut picture cannot play a loop.
  tufo_flor: { stillTo: 1, give: GIVE.stem },
  tufo_capim: { stillTo: 1, give: GIVE.stem },
  arbusto: { stillTo: 12, give: GIVE.smallTree },
  'brejo-taboa': { stillTo: 8, give: GIVE.flower },
  'brejo-aguape': { stillTo: 11, give: GIVE.stem },
  'arvore-broto': { stillTo: 7, give: GIVE.stem },
  arvore_muda: { stillTo: 12, give: GIVE.sapling },
  pinheiro_muda: { stillTo: 10, give: GIVE.sapling },
  toco_muda: { stillTo: 28, give: GIVE.sapling },
  'toco_muda-pinheiro': { stillTo: 25, give: GIVE.sapling },
  laranjeira_muda: { stillTo: 8, give: GIVE.sapling },
  mangueira_muda: { stillTo: 8, give: GIVE.sapling },
  jabuticabeira_muda: { stillTo: 8, give: GIVE.sapling },
  arvore_nova: { stillTo: 26, give: GIVE.smallTree },
  'arvore-clara_nova': { stillTo: 26, give: GIVE.smallTree },
  'arvore_nova-alta': { stillTo: 35, give: GIVE.smallTree },
  'arvore-fria_nova-alta': { stillTo: 35, give: GIVE.smallTree },
  'arvore_nova-larga': { stillTo: 28, give: GIVE.smallTree },
  'arvore-clara_nova-larga': { stillTo: 28, give: GIVE.smallTree },
  'arvore_nova-torta': { stillTo: 29, give: GIVE.smallTree },
  'arvore-fria_nova-torta': { stillTo: 29, give: GIVE.smallTree },
  'arvore_nova-dupla': { stillTo: 36, give: GIVE.smallTree },
  'arvore-fria_nova-dupla': { stillTo: 36, give: GIVE.smallTree },
  'arvore_galhos-b': { stillTo: 62, give: GIVE.bigTree },
  'arvore_galhos-c': { stillTo: 62, give: GIVE.bigTree },
  'ipe-amarelo_verde': { stillTo: 59, give: GIVE.bigTree },
  'ipe-amarelo_florido': { stillTo: 59, give: GIVE.bigTree },
}

/**
 * Pieces that move on their own (beauty pass step 2, Lucas 2026-12-09): the map piece's frame name -> its loop, whose
 * frames `<loop> 0`, `<loop> 1`, ... atelier writes into the pieces atlas (style export.loopsInAtlas), so moving pieces
 * draw in one batch with the rest. Wind sway is an atelier stack (`art/anims/vento-*`, loop `pilha_<stack>`). Without its frames a piece stays still.
 */
export const PIECE_LOOPS: Readonly<Record<string, string>> = {
  arvore: 'pilha_vento-arvore',
  // The Morro's own name for the same picture.
  'arvore_galhos-a': 'pilha_vento-arvore',
  arvore_torta: 'pilha_vento-arvore-torta',
  'arvore-clara': 'pilha_vento-arvore-torta-clara',
  'arvore-fria': 'pilha_vento-arvore-dupla-fria',
  arvore_cipos: 'pilha_vento-arvore-cipos',
  'arvore-fria_cipos-alta': 'pilha_vento-arvore-cipos-alta',
  'arvore-clara_cipos-torta': 'pilha_vento-arvore-cipos-torta',
  arvore_larga: 'pilha_vento-arvore-larga',
  'arvore-clara_larga': 'pilha_vento-arvore-larga-clara',
  arvore_alta: 'pilha_vento-arvore-alta',
  'arvore-fria_alta': 'pilha_vento-arvore-alta-fria',
  pinheiro: 'pilha_vento-pinheiro',
  'pinheiro-frio': 'pilha_vento-pinheiro-fino',
  pinheiro_largo: 'pilha_vento-pinheiro-largo',
  pinheiro_velho: 'pilha_vento-pinheiro-velho',
  pinheiro_araucaria: 'pilha_vento-araucaria',
  'pinheiro_araucaria-b': 'pilha_vento-araucaria-b',
  'pinheiro_araucaria-jovem': 'pilha_vento-araucaria-jovem',
  'pinheiro_araucaria-alta': 'pilha_vento-araucaria-alta',
  arbusto: 'pilha_vento-arbusto',
  mato: 'pilha_vento-mato',
  'canteiro-de-margaridas': 'pilha_vento-canteiro-de-margaridas',
  bandeirinhas: 'pilha_vento-bandeirinhas',
  'arco-de-serpentina': 'pilha_vento-arco-de-serpentina',
  'balao-de-enfeite': 'pilha_vento-balao-de-enfeite',
  'carroca-enfeitada': 'pilha_vento-carroca-enfeitada',
  caramanchao: 'pilha_vento-caramanchao',
  'casa-na-arvore': 'pilha_vento-casa-na-arvore',
  gazebo: 'pilha_vento-gazebo',
  mirante: 'pilha_vento-mirante',
  'mesa-com-toalha-xadrez': 'pilha_vento-mesa-com-toalha-xadrez',
  'espantalho-enfeitado': 'pilha_vento-espantalho-enfeitado',
  parreira: 'pilha_vento-parreira-com-uva',
  parreira_muda: 'pilha_vento-parreira-muda',
  parreira_jovem: 'pilha_vento-parreira-jovem',
  parreira_adulta: 'pilha_vento-parreira-adulta',
  'parreira_com-uva': 'pilha_vento-parreira-com-uva',
  tufo_p: 'pilha_vento-tufo-p',
  tufo_m: 'pilha_vento-tufo-m',
  tufo_g: 'pilha_vento-tufo-g',
  tufo_capim: 'pilha_vento-tufo-capim',
  tufo_flor: 'pilha_vento-tufo-flor',
  tufo_ralo: 'pilha_vento-tufo-ralo',
  junco_baixo: 'pilha_vento-junco-baixo',
  junco_alto: 'pilha_vento-junco-alto',
  junco_moita: 'pilha_vento-junco-moita',
  laranjeira: 'pilha_vento-laranjeira-com-fruta',
  laranjeira_jovem: 'pilha_vento-laranjeira-jovem',
  laranjeira_adulta: 'pilha_vento-laranjeira-adulta',
  laranjeira_flor: 'pilha_vento-laranjeira-flor',
  'laranjeira_com-fruta': 'pilha_vento-laranjeira-com-fruta',
  mangueira: 'pilha_vento-mangueira-com-fruta',
  mangueira_jovem: 'pilha_vento-mangueira-jovem',
  mangueira_adulta: 'pilha_vento-mangueira-adulta',
  mangueira_flor: 'pilha_vento-mangueira-flor',
  'mangueira_com-fruta': 'pilha_vento-mangueira-com-fruta',
  jabuticabeira: 'pilha_vento-jabuticabeira-com-fruta',
  jabuticabeira_jovem: 'pilha_vento-jabuticabeira-jovem',
  jabuticabeira_adulta: 'pilha_vento-jabuticabeira-adulta',
  jabuticabeira_flor: 'pilha_vento-jabuticabeira-flor',
  'jabuticabeira_com-fruta': 'pilha_vento-jabuticabeira-com-fruta',
}

/** A grass tuft's two bends under a foot (atelier stacks `pisada-tufo-<form>-<dir|esq>`, played once). */
export interface GrassBend {
  right: string
  left: string
}

const bendOf = (form: string): GrassBend => ({
  right: `pilha_pisada-tufo-${form}-dir`,
  left: `pilha_pisada-tufo-${form}-esq`,
})

/**
 * Grass that bends when someone walks through it (Lucas 2026-12-10): the map piece's frame name -> its bends. The
 * tuft leans away from the foot, springs back a pixel past rest and goes back to its wind sway. Looks only.
 */
export const GRASS_BENDS: Readonly<Record<string, GrassBend>> = {
  tufo_p: bendOf('p'),
  tufo_m: bendOf('m'),
  tufo_g: bendOf('g'),
  tufo_capim: bendOf('capim'),
  tufo_flor: bendOf('flor'),
  tufo_ralo: bendOf('ralo'),
}

/** How near a foot must pass to bend a tuft: half-axes of an ellipse lying on the iso ground (tiles across). */
export const GRASS_STEP_REACH_TILES = 0.35

/** Each looping piece plays at its own speed within this share of the strip's, so a grove never sways in step. */
export const LOOP_SPEED_SPREAD = 0.15

/** How often a fish rings the backwater's surface (ms, a random wait in this range after each ring). */
export const FISH_RING_EVERY_MS = { min: 5_000, max: 14_000 } as const

/**
 * Looping effects laid on a piece (beauty pass step 2): the map piece's frame name -> an effect drawn on the piece's
 * own frame, so it sits on the piece's foot and draws just over it (the fountain's water, Lucas 2026-12-10).
 */
export const PIECE_LOOP_EFFECTS: Readonly<Record<string, EffectArt>> = {
  chafariz: EFFECT.fountain,
}
