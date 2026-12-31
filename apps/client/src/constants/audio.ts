import type { OrderNpc, VillageNpcId } from '@ff2/shared'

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
/** Under a jingle the music keeps this share of its volume (sound map: ~6 dB down) and comes back as it ends. */
export const JINGLE_DUCK = { share: 0.5, downMs: 60, upMs: 500 } as const

/** Sound ids the farm plays (a variant family names all its `_n` sounds). */
export const SOUND = {
  howl: 'canto_uivo',
  frog: 'canto_sapo',
  biluClicks: 'bilu_estalos',
  monjolo: 'monjolo',
  oven: 'fogo_loop',
  bica: 'bica_agua',
  repairSeal: 'selo',
  greenhouse: 'estufa',
  cat: 'gato',
  sneeze: 'espirro',
  lieDown: 'deitar',
  yawn: 'bocejo',
  knock: 'bater_porta',
  buildDone: 'obra_pronta',
  doorOpen: 'porta_abrir',
  doorClose: 'porta_fechar',
  bobberSplash: 'boia_cai',
  bubbles: 'ui_bolha',
  reactionOi: 'reacao_oi',
  reactionValeu: 'reacao_valeu',
  reactionKkk: 'reacao_kkk',
  reactionEita: 'reacao_eita',
  reactionFesta: 'reacao_festa',
  anaGreeting: 'ui_ana',
  tap: 'ui_toque',
  /** Clothes or their colour changed on the character screen: a muffled wooden tap. */
  cloth: 'ui_tecido',
  /** The wind chime (variants sino_vento_1..3): fireflies and the glass of the porch jar (#206), until it has its own. */
  windChime: 'sino_vento',
  /** Good luck powder thrown on a friend's plant (#359): the hand's soft swish, then fairy dust as it leaves the hands. */
  luckSwish: 'pozinho_vento',
  luckPowder: 'pozinho_sorte',
  /** The character screen's dice: a wooden die rolling on the paper. */
  dice: 'ui_dado',
  /** The biome draw at farm creation (#710): a knock per picture that goes by, and the viola as the drawn one lands. */
  biomeTick: 'ui_sorteio',
  biomeLands: 'jingle_sitio',
  /** The quill writing the farm's name on the deed (#710): one of three scratches. Also the wings of #206, for now. */
  quill: 'pena_risca',
  /** The hand stamp slams on the deed's wax (#710). */
  waxStamp: 'lacre_carimba',
  denied: 'ui_negado',
  pieceLift: 'peca_levanta',
  pieceDrag: 'peca_arrasta',
  pieceLand: 'peca_assenta',
  returnPiece: 'ui_voltar',
  confirm: 'ui_confirmar',
  /** A notice that something came for the player (a friend request, a friend's answer). */
  notification: 'notificacao',
  /** A letter opens (#289). */
  letter: 'carta',
  /** A seed's receipt torn off its facts, and the strip laid back over them. */
  paperTears: 'papel_rasga',
  paperCloses: 'papel_volta',
  /** A friend comes onto the owner's farm: a knock at the gate and a small bell (#169). */
  visitArrives: 'visita_chega',
  /** A friend's theft bar filling over a plot (#191): tense and quiet, looped while it fills. */
  theftLoop: 'roubo_loop',
  /** The unit is taken. */
  theftDone: 'roubo_ok',
  /** The owner caught the thief: the loot drops. */
  theftCaught: 'roubo_pego',
  dogHappy: 'cachorro_feliz',
  dogBark: 'cachorro_late',
  open: 'ui_abrir',
  close: 'ui_fechar',
  itemIn: 'item_pegar',
  /** The tool in hand lands back in the Bolsa: the leather rustle falling, the flap's pat. */
  toolStowed: 'guardar_bolsa',
  /** A tool or seed taken out of the Bolsa into the hand: a leather rustle and a light metal clink. */
  toolTaken: 'tirar_bolsa',
  levelUp: 'jingle_nivel',
  /** A story step: the player's name written in the chapel's Golden Book (#175). */
  chapter: 'jingle_capitulo',
  /** An order on the village board delivered (#194). */
  mission: 'jingle_missao',
  lowEnergy: 'energia_baixa',
  coin: 'moeda',
  sell: 'venda',
  buy: 'compra',
  /** The "+XP" lands in the Nível medal. */
  xpIn: 'xp_ganho',
  /** The loading hen reaches the end of her straw: the map is ready. */
  mapReady: 'carregado',
  till: 'enxada',
  plant: 'plantar',
  /** A tree seed goes into the grass (#150). */
  treePlant: 'muda_plantar',
  water: 'regar',
  harvest: 'colher',
  /** The one bite of a dish held in the hand; the mouthful out of a bowl, a plate or a jar (variants _1.._3). */
  bite: 'morder',
  mouthful: 'saborear',
  drawWater: 'gotas',
  /** A blow of the machado on a trunk (variants machado_1..3). */
  chop: 'machado',
  /** The creak and crash of a felled tree. */
  treeFalls: 'arvore_cai',
  /** A stump wrenched out. */
  stumpPulled: 'toco_arrancar',
  /** The foice through tall weeds (variants foice_1..2). */
  scythe: 'foice',
  /** The foice's blade whistling through the air before the cut (variants foice_zas_1..2). */
  scytheWhoosh: 'foice_zas',
  /** The picareta on a rock: a metal clink and a crack (variants picareta_1..3). */
  pickaxe: 'picareta',
  /**
   * The forge's bellows as ore goes in (#173). Stand-in: the foice's whoosh until `fole` is made on Lucas's Mac.
   */
  bellows: 'foice_zas',
  /** The anvil's ring after the bellows (#173). Stand-in: the picareta until `bigorna` is made on Lucas's Mac. */
  anvil: 'picareta',
  /** A rock bursting into stones. */
  rockBreaks: 'pedra_quebra',
  /** The deep mine's wall crystals rung by a tap: a tall cluster, a low one (variants _1.._2). */
  crystalTall: 'cristal_alto',
  crystalLow: 'cristal_baixo',
  bat: 'morcego',
  batFlock: 'revoada',
  /** A fallen tree's logs thudding on the grass. */
  logsLand: 'toras_caem',
  /** The garden gate's sign is paid (#139): the gate's creak and latch. */
  gate: 'porteira',
  /** A garden fence board lands one cell out (#139): a short knock on wood (audio/acoes.cx.js). */
  fenceKnock: 'cerca_toc',
  stepGrass: 'passo_grama',
  /** A step into a puddle after rain (#309). */
  stepPuddle: 'poca_pisar',
  stepEarth: 'passo_terra',
  /** A horse's neigh (#888). */
  neigh: 'cavalo',
  /** One note of the horse's whistle, played twice (`WHISTLE_BLOW`). */
  horseWhistle: 'apito',
} as const

/**
 * Hooves (#888). They must never tire on a long ride (Lucas 2026-12-29): they fall up to 8 times a second and steps 3, so
 * with this gain the fastest horse sounds as loud as the farmer's own steps, and the others softer (measured in LUFS).
 */
export const HOOF_SOUND = { earth: 'casco_terra', grass: 'casco_grama', gain: 0.5 } as const

/** The mine cart (#184): rails clacking as it rolls out (speeding up) and in (slowing down), and its stop. */
export const CART_SOUND = { leaves: 'carrinho_sai', arrives: 'carrinho_chega', stops: 'carrinho_baque' } as const
/** The boarded mine mouth rattled by a refused step (#184): its planks creak and knock. */
export const BOARDED_MOUTH_SOUND = 'tabuas_rangem'
/** The trail's biome sign (#337): it drops on its cords and knocks to a stop; later it rises away. */
export const BIOME_SIGN_SOUND = { drops: 'placa_desce', rises: 'placa_sobe' } as const

/** The login's theme; the screens that make the farmer and the farm fade it into the farm's own music. */
export const ENTRY_MUSIC = 'tema'
/** The farm's music by the hour. */
export const FARM_MUSIC = { day: 'fazenda_dia', night: 'fazenda_noite' } as const
export const FOREST_MUSIC = { day: 'morro_dia', night: 'morro_noite' } as const
export const TRAIL_MUSIC = { day: 'trilha_dia', night: 'trilha_noite' } as const
export const RIVER_MUSIC = { day: 'rio_dia', night: 'rio_noite' } as const
export const BREJO_MUSIC = { day: 'brejo_dia', night: 'brejo_noite' } as const
const VILLAGE_MUSIC = { day: 'vila_dia', night: 'vila_noite' } as const
const MINE_MUSIC = { entrance: 'mina_entrada', crystals: 'mina_cristais', depths: 'mina_profundezas' } as const

/** The mine changes at the crystal galleries and the deepest band, never at dusk. */
export function mineMusicAt(floor: number): string {
  if (floor >= 26) return MINE_MUSIC.depths
  return floor >= 16 ? MINE_MUSIC.crystals : MINE_MUSIC.entrance
}

/** Long tracks fetched only on the first visit to their place, hour or depth. */
export const AREA_MUSIC: ReadonlySet<string> = new Set([
  ...Object.values(FOREST_MUSIC),
  ...Object.values(TRAIL_MUSIC),
  ...Object.values(RIVER_MUSIC),
  ...Object.values(BREJO_MUSIC),
  ...Object.values(VILLAGE_MUSIC),
  ...Object.values(MINE_MUSIC),
])

/** The share of its volume the farm's music plays at while the player makes the farmer and the farm (very soft, Lucas 2026-12-24). */
export const SETUP_MUSIC_SHARE = 0.35

/** Each speaker's dialogue voice: a family of syllables (`fala_<npc>_1..9`, audio/ui.cx.js). */
export const NPC_VOICE = {
  uncle: 'fala_tio',
} as const

const HIGH_VOICE_PITCH = 3
const SEMITONES_PER_OCTAVE = 12
const HIGH_VOICE = {
  id: 'fala_tia',
  semitones: HIGH_VOICE_PITCH,
  speed: 2 ** (HIGH_VOICE_PITCH / SEMITONES_PER_OCTAVE),
}

/**
 * The village's people's voices, by VillageNpcId: a syllable family and a pitch step (semitones) on top of the line's
 * own. Dona Cida, Ana and Patricia share Tia Lurdinha's syllables. The higher voices also speak faster.
 */
export const VILLAGE_NPC_VOICE: Readonly<Record<VillageNpcId, { id: string; semitones: number; speed?: number }>> = {
  patricia: HIGH_VOICE,
  lurdinha: { id: 'fala_tia', semitones: 0 },
  cida: { id: 'fala_tia', semitones: -2 },
  ana: HIGH_VOICE,
  cedinho: { id: NPC_VOICE.uncle, semitones: 0 },
  // His father's voice, younger and in more of a hurry.
  guilherme: { id: NPC_VOICE.uncle, semitones: 4, speed: 2 ** (HIGH_VOICE_PITCH / SEMITONES_PER_OCTAVE) },
}

/** Who thanks for an order: the village's people and Wilso, who sounds a little higher than Tio Cedinho. */
export const ORDER_VOICE: Readonly<Record<OrderNpc, { id: string; semitones: number; speed?: number }>> = {
  ...VILLAGE_NPC_VOICE,
  wilso: { ...VILLAGE_NPC_VOICE.cedinho, semitones: 2 },
}

/**
 * How a typed line is voiced (audio/demo-falas.cx.js, as voiced-gibberish games do): one syllable every
 * `lettersPerSyllable` letters of a word, each word on its own pitch (a random step of up to `wordSpread` semitones,
 * the first word `firstWordLift` higher, the line falling `lineFall` over its words), the last word falling
 * `endFall` or, on a question, rising `questionRise` over its syllables.
 */
export const DIALOG_VOICE = {
  lettersPerSyllable: 2.5,
  wordSpread: 1.2,
  firstWordLift: 0.8,
  lineFall: 1.5,
  endFall: 1.5,
  questionRise: 3,
  /** More syllables than this due in one frame means the line was skipped to its end: stay quiet. */
  maxDuePerFrame: 2,
} as const

/** A word an NPC doesn't babble but makes the sound of. */
export interface SpeechSound {
  /** The word as it is written in a line, without its punctuation; `i` flag, as a line may start with it. */
  readonly word: RegExp
  readonly id: string
  /** Set so it is no louder than the speaker's own babble, measured in LUFS: it must never startle (Lucas 2026-12-29). */
  readonly gain: number
  /** How long the sound is heard; the word takes this long to be typed, so nobody talks over it. */
  readonly ms: number
}

/** The words of the lines that have a sound of their own, whoever says them: one more line here is all a new one needs. */
export const SPEECH_SOUNDS: readonly SpeechSound[] = [
  // Guilherme's "Iiirrrí!" (#888): the horses' own neigh.
  { word: /^i{2,}r{2,}í$/iu, id: SOUND.neigh, gain: 0.4, ms: 1200 },
  // Patricia's "Atchim!", also when her mother tells of it. The one the cat gives her sounds by itself (VillageCatFigure).
  { word: /^atchim$/iu, id: SOUND.sneeze, gain: 0.8, ms: 800 },
]

/** Day ambience per biome (amb_<biome>). */
export const AMBIENCE_PREFIX = 'amb_'

/**
 * Far calls scattered at random over an ambience bed (variant families of audio/ambiente.cx.js canto_*): one of
 * `ids`, after a random wait between `minGapMs` and `maxGapMs`.
 */
export interface AmbientCallSet {
  readonly ids: readonly string[]
  readonly minGapMs: number
  readonly maxGapMs: number
}

/** What a place sounds like in one part of the day: music, its bed and its far calls. */
export interface PlaceSoundLook {
  readonly music?: string
  readonly ambience: string
  readonly calls: AmbientCallSet
}

/** A place's day and night sound, switched at the Brasília hour (DAY_START_HOUR / NIGHT_START_HOUR). */
export interface PlaceSounds {
  readonly day: PlaceSoundLook
  readonly night: PlaceSoundLook
}

/** Farm birds are soft and sporadic (Lucas 2026-12-10): one call every 15 to 45 s, not a flock in the bed. */
const FARM_DAY_CALLS: AmbientCallSet = { ids: ['canto_passaro'], minGapMs: 15_000, maxGapMs: 45_000 }
/** Farm night (Lucas 2026-12-10, "fazenda viva"): frogs and the owl now and then over soft crickets. */
const FARM_NIGHT_CALLS: AmbientCallSet = { ids: ['canto_sapo', 'canto_coruja'], minGapMs: 12_000, maxGapMs: 35_000 }
const FARM_NIGHT: PlaceSoundLook = { music: FARM_MUSIC.night, ambience: 'amb_noite', calls: FARM_NIGHT_CALLS }

/** The farm's sound by biome: the biome's day bed (amb_<biome>), the same night everywhere. */
export function farmSounds(biome: string): PlaceSounds {
  return {
    day: { music: FARM_MUSIC.day, ambience: `${AMBIENCE_PREFIX}${biome}`, calls: FARM_DAY_CALLS },
    night: FARM_NIGHT,
  }
}

/** The village: people's murmur, hens and birds by day; empty at night, a far dog now and then (Lucas 2026-12-10). */
export const VILLAGE_SOUNDS: PlaceSounds = {
  day: {
    music: VILLAGE_MUSIC.day,
    ambience: 'amb_vila',
    calls: { ids: ['canto_galinha', 'canto_passaro'], minGapMs: 18_000, maxGapMs: 50_000 },
  },
  night: {
    music: VILLAGE_MUSIC.night,
    ambience: 'amb_vila_noite',
    calls: { ids: ['canto_cao'], minGapMs: 30_000, maxGapMs: 80_000 },
  },
}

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

/** The groups the player sets apart in the menu under the Nível medal. */
export type SoundGroup = 'music' | 'ambience' | 'effects' | 'voice'
/** The group of each bus (a bus not listed is an effect: soundSettings.groupOfBus). */
export const SOUND_GROUP_OF_BUS: Readonly<Record<string, SoundGroup>> = {
  music: 'music',
  ambience: 'ambience',
  jingle: 'effects',
  sfx: 'effects',
  ui: 'effects',
}
/** Whole steps of a group's volume (one segment each on its track). */
export const SOUND_LEVELS = 5
/** Where this browser keeps the player's sound settings (Lucas 2026-12-11: on the device, not on the server). */
export const SOUND_SETTINGS_STORAGE_KEY = 'ff2.sound'

/**
 * What another player does near (a blow, a cast; Lucas 2026-12-25): heard whole this near (tiles), fainter from there
 * on, not at all from `silentFromTiles`.
 */
export const OTHERS_EARSHOT = { wholeWithinTiles: 4, silentFromTiles: 12 } as const
