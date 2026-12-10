/** Sounds from audio/ (chirp), exported by `pnpm audio:export` with a manifest (docs/audio/sound-map.md). */
export const AUDIO_PATH = 'assets/'
export const AUDIO_MANIFEST_KEY = 'audio-manifest'
export const AUDIO_MANIFEST_URL = 'audio/manifest.json'

/** Volume per bus (the export already levels each sound to its bus's target peak). */
export const AUDIO_BUS_VOLUME: Readonly<Record<string, number>> = {
  music: 0.55,
  ambience: 0.6,
  jingle: 0.8,
  sfx: 0.9,
  ui: 0.7,
}
/** Repeating sounds get a small random pitch at play time (sound map: ±1 semitone), in cents. */
export const AUDIO_DETUNE_CENTS = 100
/** Music and ambience fade in over this long. */
export const AUDIO_FADE_MS = 2000

/** Sound ids the farm plays (a variant family names all its `_n` sounds). */
export const SOUND = {
  bubbles: 'ui_bolha',
  tap: 'ui_toque',
  /** Clothes changed on the character screen: a soft swish of cloth. */
  cloth: 'ui_tecido',
  /** The character screen's dice: a wooden die rolling on the paper. */
  dice: 'ui_dado',
  denied: 'ui_negado',
  confirm: 'ui_confirmar',
  open: 'ui_abrir',
  close: 'ui_fechar',
  itemIn: 'item_pegar',
  levelUp: 'jingle_nivel',
  lowEnergy: 'energia_baixa',
  coin: 'moeda',
  sell: 'venda',
  buy: 'compra',
  till: 'enxada',
  plant: 'plantar',
  water: 'regar',
  harvest: 'colher',
  drawWater: 'gotas',
  stepGrass: 'passo_grama',
  stepEarth: 'passo_terra',
  musicDay: 'fazenda_dia',
  musicNight: 'fazenda_noite',
  ambienceNight: 'amb_noite',
} as const

/** Day ambience per biome (amb_<biome>). */
export const AMBIENCE_PREFIX = 'amb_'

/**
 * Actions in a row climb a scale (audit 01, 3.4): the same sound played again within `withinMs` of the last goes one
 * step up the major pentatonic (semitones), staying on the top step; a pause starts it at the bottom again. Plot work
 * from the queue and harvesting several plots are the rows; steps stay random.
 */
export const SOUND_STREAK = {
  withinMs: 1500,
  semitones: [0, 2, 4, 7, 9, 12, 14, 16] as readonly number[],
} as const
/** The rising tick of each star of a harvest, one scale step per star. */
export const STAR_TICK_STEPS: readonly number[] = [0, 4, 7]
