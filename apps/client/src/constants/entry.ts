/**
 * The entry screens (title, login, character creation, farm creation): layout in art px of the game canvas, timings,
 * colours and every text the player reads (pt-BR). Pictures are in constants/entryArt.ts.
 */
import { atDensity, BALD_STYLE, type CharacterBody, type FarmNameProblem, type WearSlot } from '@ff2/shared'
import { LIGHT_MAP_DEPTH } from './lighting'

/** Query flag that shows the entry screens even with ?debug or ?perf (which skip them straight to the farm). */
export const ENTRY_QUERY_FLAG = 'entrada'

/** Font texture keys (atelier fonts registered as bitmap fonts). The label font is the M1 one. */
export const HUD_FONT_KEY = 'fonte_hud'
export const HUD_FONT_INFO_KEY = 'fonte_hud_info'
/** A size up from the HUD font, for the one big button of a screen. */
export const BUTTON_FONT_KEY = 'fonte_botao'
export const BUTTON_FONT_INFO_KEY = 'fonte_botao_info'
/** Small outlined digits for the counts in an item's corner (3x5 dots, about 70 % of the HUD face). */
export const COUNT_FONT_KEY = 'fonte_contagem'
export const COUNT_FONT_INFO_KEY = 'fonte_contagem_info'
/** Small dark capitals for paper tags in the world: the village people's names (3x5 dots, critic 2026-12-11). */
export const NAME_FONT_KEY = 'fonte_nome'
export const NAME_FONT_INFO_KEY = 'fonte_nome_info'
/** Small dark digits with a thousands dot for a bag footer's receipt ("120 X 1.725", #350; critic r1). */
export const RECEIPT_FONT_KEY = 'fonte_recibo'
export const RECEIPT_FONT_INFO_KEY = 'fonte_recibo_info'
/** The same capitals in cream, painted on wood: the "Fechado" plank on a villager's door. */
export const PLAQUE_FONT_KEY = 'fonte_placa'
export const PLAQUE_FONT_INFO_KEY = 'fonte_placa_info'
export const ICONS_KEY = 'icones'
export const ICONS_INFO_KEY = 'icones_info'

/**
 * Above the backdrop, the characters and every widget. The paper sits above the hour's light map (LIGHT_MAP_DEPTH and
 * what is added over it), so only the scene behind it takes the light: the farm-creation talk is lit like the farm.
 */
const OVER_THE_LIGHT = LIGHT_MAP_DEPTH + 1000
export const ENTRY_DEPTH = {
  backdrop: 0,
  characters: 10,
  widgets: OVER_THE_LIGHT + 100,
  overlay: OVER_THE_LIGHT + 200,
} as const

export const LAYOUT = {
  /** Space kept free at every screen edge. */
  margin: atDensity(6),
  logoTop: atDensity(14),
  /** Title screen: the loading bar / the "tap" line, measured from the bottom. */
  titlePromptFromBottom: atDensity(46),
  buttonGap: atDensity(6),
  /** Login: the buttons sit this far up from the bottom. */
  loginButtonsFromBottom: atDensity(40),
  /** Character creation. */
  bannerTop: atDensity(8),
  /** Character creation on a short screen: the most the column moves up when it leaves the title out. */
  titleRoom: atDensity(40),
  /** The status line under "Pronto" (one line of the HUD font). */
  statusLineHeight: atDensity(10),
  previewFoot: atDensity(122),
  /** The farmer is drawn at its size (the portrait sheets are three times the farm's), never blown up (Lucas 2026-12-10). */
  previewScale: 1,
  /** The turn arrows stand beside the farmer's knees, near the thumb (Lucas 2026-12-10), not by its head. */
  turnButtonOffsetX: atDensity(38),
  turnButtonAboveFoot: atDensity(20),
  /** Rows of the options paper: four at most a step, so the round arrows keep a gap and the pips fit. */
  optionRowHeight: atDensity(20),
  /** The first row's top, down from the paper's top; "Sortear" sits at the paper's foot, its middle this far up. */
  optionsTop: atDensity(6),
  randomButtonFromBottom: atDensity(13),
  /** In a button with an icon before its label: the gap between them. */
  iconLabelGap: atDensity(2),
  optionLabelX: atDensity(10),
  optionValueX: atDensity(104),
  optionArrowOffset: atDensity(40),
  pairedStyleX: atDensity(39),
  pairedColorX: atDensity(117),
  pairedArrowOffset: atDensity(27),
  toneValueX: atDensity(113),
  toneArrowOffset: atDensity(31),
  textInset: atDensity(2),
  swatchWidth: atDensity(24),
  swatchHeight: atDensity(10),
  swatchEdge: atDensity(1),
  panelGap: atDensity(5),
  /** Half a round wood button (ui-bolha, 20 wide): the back arrow beside a plank. */
  roundButtonHalf: atDensity(10),
  backButtonGap: atDensity(2),
  /**
   * Farm creation: where the two characters stand on the backdrop (art px from its top-left), on the grass in front
   * of the porch steps of sitio-abandonado. The backdrop slides up until both feet clear the speech box.
   */
  uncleFoot: { x: atDensity(78), y: atDensity(262) },
  playerFoot: { x: atDensity(98), y: atDensity(272) },
  /** Room left between the lower foot and the top of the speech box. */
  stageAboveDialog: atDensity(6),
  dialogFromBottom: atDensity(6),
  dialogPadding: atDensity(7),
  deedTitleTop: atDensity(10),
  deedFieldTop: atDensity(56),
  /** The "Nome do sítio:" line's top, above the field's middle. */
  deedLabelAbove: atDensity(24),
  deedMessageTop: atDensity(72),
  cardPictureInset: atDensity(6),
  cardTextGap: atDensity(6),
  /** Inside the biome note: the text's distance from the paper's edges. */
  notePadding: atDensity(5),
  textLineGap: atDensity(2),
  /** Reveal card: the biome name sits this far right of centre, its icon this far left of the name. */
  biomeNameShift: atDensity(9),
  biomeIconGap: atDensity(10),
  /** The drawn ▲/▼ before each line of the biome note: its drawn width (in its icon cell) and the gap to the text. */
  noteMarkerWidth: atDensity(8),
  noteMarkerGap: atDensity(3),
} as const

/**
 * The farmer on the character screen answers a change with a hop (squash, rise stretched, land squashed, settle) and a
 * puff of dust at the feet (Lucas 2026-12-10). Scales are factors of the preview's own scale; a drag across the
 * farmer of `dragStepPx` turns it one facing.
 */
export const PREVIEW_FEEL = {
  hopPx: atDensity(4),
  crouch: { scaleX: 1.1, scaleY: 0.9, ms: 60 },
  rise: { scaleX: 0.94, scaleY: 1.08, ms: 120 },
  fallMs: 110,
  land: { scaleX: 1.08, scaleY: 0.92, ms: 70 },
  settleMs: 120,
  dragStepPx: atDensity(14),
  /** Where a drag turns the farmer: this box stands on its feet, centred. */
  dragArea: { width: atDensity(40), height: atDensity(52) },
} as const

/**
 * The farm-creation talk (TalkGestures): the listener nods this long after a line is all shown; the speaker hops
 * `hopPx` when a line starts, and the speech dots sit `dotsAboveHead` over their head.
 */
export const TALK_FEEL = {
  nodAfterMs: 250,
  hopPx: atDensity(1),
  hopMs: 90,
  dotsAboveHead: atDensity(4),
} as const

/** The paper bubble with three bobbing ink dots over whoever is speaking (SpeechDots). */
export const SPEECH_DOTS = {
  width: atDensity(17),
  height: atDensity(9),
  count: 3,
  dotRadius: atDensity(1),
  dotGap: atDensity(4),
  bobPx: atDensity(1),
  bobMs: 160,
  staggerMs: 120,
  restMs: 260,
} as const

/** The live backdrop (LiveBackdrop): the sky band drifts sideways this fast, whole art px at a time. */
export const BACKDROP_LIFE = { skyDriftPxPerSecond: atDensity(1.5) } as const

/**
 * Birds far away crossing the character screen's sky (art/pieces/passaro-*: three drawn wing poses). A flock of 1-3
 * every gapMs, at heightShare of the sky band; each flaps flapsPerBurst beats (poseMs a pose), then glides on open
 * wings (glideFrame) for glideMs. Slow and small, so they read as far.
 */
export const DISTANT_BIRDS = {
  flapFrames: ['passaro-cima', 'passaro-meio', 'passaro-baixo', 'passaro-meio'],
  glideFrame: 'passaro-meio',
  /** Where glideFrame is in flapFrames: the flap goes on from there. */
  glidePose: 1,
  poseMs: 110,
  flapsPerBurst: [2, 4],
  glideMs: [900, 2200],
  firstDelayMs: 2500,
  gapMs: [9000, 18000],
  flock: [1, 3],
  /** Each follower: px behind the one before, and px above or below the lead. */
  flockOffset: [atDensity(9), atDensity(4)],
  heightShare: [0.2, 0.6],
  speedPxPerSecond: atDensity(10),
  speedSpread: [0.85, 1.15],
} as const

/** The title screen's backdrop is drawn from this art row at the top of the screen, so the house sits high. */
export const TITLE_BACKDROP_TOP = 0

/** The title's "no connection" notice on paper: it retries by itself, and a tap retries at once. */
export const CONNECTION_NOTICE = {
  retryEveryMs: 5000,
  /** A refusal can come back at once: "Conectando..." stays at least this long so the player sees the tap counted. */
  minConnectingMs: 700,
  dotEveryMs: 350,
  maxDots: 3,
  shakeMs: 60,
  shakeRepeats: 3,
  shakeOffset: atDensity(2),
} as const

export const TIMING = {
  slowJoinMs: 500,
  promptBlinkMs: 600,
  buttonPressMs: 80,
  typewriterCharMs: 28,
  fadeMs: 250,
  /** Once the game has loaded, the loading bar and its hen fade away together. */
  loaderLeaveMs: 250,
  /** The biome draw: pictures flash by, slowing down, then the drawn one lands. */
  drawSpinSteps: 12,
  drawFirstStepMs: 60,
  drawStepGrowth: 1.18,
  revealPopMs: 220,
  /** "Começar" pops in under the note once Tio is done, and only answers after the guard (the closing tap is not a press). */
  startShowMs: 160,
  startPopMs: 250,
  startGuardMs: 350,
  /** A player who waits this long after "Começar" shows gets a soft pulse on it, again every gap. */
  startIdlePulseMs: 2000,
  startPulseMs: 500,
  startPulseGapMs: 1100,
  turnPreviewMs: 900,
} as const

/** Palette colours (art/projeto.json) used in code: the loading bar fill and the error text tint. */
export const COLOUR = {
  fadeBlack: 0x000000,
} as const
/** "Começar" on the biome reveal pops in from this scale (Back ease overshoots it a little) and pulses to this. */
export const START_FEEL = { popFromScale: 0.9, pulseScale: 1.05 } as const
export const PRESSED_TINT = 0xd8c8b0
export const DISABLED_ALPHA = 0.5
/**
 * A button that still answers but is not ready yet ("Pronto" with no name): its plank keeps its light wood, about 30%
 * less saturated (ColorMatrix saturate), the label in the plank's mid tone, and no press spring (critic r1). When it
 * becomes ready it pops from `readyPopScale` back to its size.
 */
/** Which choice a row shows, as pips under its value (critic 2026-12-10: dots read at a glance, "1/6" did not). */
export const OPTION_PIPS = {
  valueRise: atDensity(4),
  pipsDrop: atDensity(6),
  spacing: atDensity(5),
  current: 'pip-cheio',
  other: 'pip-vazio',
} as const

/**
 * Character creation in steps (Lucas 2026-12-10): each step's title on the banner and its rows on the paper. The name
 * is asked on the first step, which only moves on with a valid name; "Sortear" rolls the step's own rows.
 */
export const CHARACTER_STEPS = [
  { title: 'Nome e corpo', rows: ['corpo'], askName: true, dice: false, hatOff: false },
  // the hat comes off while the hair is picked: it would hide the cut
  { title: 'Cabelo e pele', rows: ['corte', 'cabelo', 'pele', 'barba'], askName: false, dice: true, hatOff: true },
  {
    title: 'Roupas',
    rows: ['blusa', 'camisa', 'parte-baixo', 'calca', 'botas', 'chapeu'],
    askName: false,
    dice: true,
    hatOff: false,
  },
] as const satisfies readonly {
  title: string
  rows: readonly CharacterOption[]
  askName: boolean
  dice: boolean
  hatOff: boolean
}[]
/** The hat's wear item, taken off the farmer on a step with `hatOff`. */
export const HAT_ITEM = 'chapeu'
/** The progress dots under the banner: done and current steps, steps to come; their spacing and drop. */
export const STEP_DOTS = {
  done: 'etapa-feita',
  todo: 'etapa-aberta',
  spacing: atDensity(10),
  belowBanner: atDensity(7),
} as const
/** A new step's widgets fade in over this long. */
export const STEP_FADE_MS = 140

export const DIMMED_LOOK = { saturate: -0.45, captionTint: 0xc8925f, readyPopScale: 1.06, readyPopMs: 180 } as const
/** A wood button sinks to this size while pressed (about 5%, Lucas 2026-12-10) and springs back on release. */
export const BUTTON_FEEL = { pressScale: 0.95, sinkMs: 50, springMs: 120 } as const
/** "Pronto" pressed with no name: the name field shakes this far, this many swings, over this long. */
export const FIELD_SHAKE = { px: atDensity(3), swings: 3, ms: 360 } as const

/** Every text of the entry screens (pt-BR, Minas speech for Tio Cedinho). */
export const ENTRY_TEXT = {
  loading: 'Carregando...',
  enteringFarm: 'Entrando na fazenda',
  googleSignIn: 'Entrar com Google',
  devSignIn: 'Entrar sem conta (dev)',
  signingIn: 'Entrando...',
  signInFailed: 'Não deu para entrar. Tente de novo.',
  /** The game is online only: without the server there is nothing to play. */
  offline: 'Sem conexão',
  offlineHint: 'Conecte-se para jogar.',
  retryConnection: 'Tentar de novo',
  retryingConnection: 'Tentando de novo...',
  /** Shown while trying again, followed by dots that come and go (CONNECTION_NOTICE). */
  connecting: 'Conectando',
  offlineSignIn: 'Sem conexão. Tente de novo.',
  ready: 'Pronto',
  nextStep: 'Próximo',
  previousStep: 'Voltar',
  next: 'Continuar',
  sign: 'Assinar',
  start: 'Começar',
  saving: 'Salvando...',
  saveFailed: 'Não deu para salvar. Tente de novo.',
  deedTitle: 'Escritura do Sítio',
  deedLabel: 'Nome do sítio:',
  deedPlaceholder: 'Sítio ...',
  characterNamePlaceholder: 'Seu nome',
  /** The dice button's label (scripted checks press it by this). */
  randomLook: 'Sortear',
  nameTaken: 'Esse nome já é de outro jogador.',
  biomeTitle: 'Seu chão é',
  uncleName: 'Tio Cedinho',
} as const

/** Drawn markers (icon sheet) that start the biome note's lines: the good side and the challenge. */
export const NOTE_MARKER_ICON = { advantage: 'lado-bom', drawback: 'lado-ruim' } as const

/** Why a name (character or farm) was refused; both follow the same rules. */
export const NAME_PROBLEM_TEXT: Record<FarmNameProblem, string> = {
  curto: 'Nome curto demais.',
  longo: 'Nome comprido demais.',
  caracteres: 'Use só letras, números e espaço.',
}

/** Tio Cedinho hands over the land. `{sobrinho}` becomes "sobrinho" or "sobrinha". */
export const UNCLE_LINES: readonly string[] = [
  'Ô, {sobrinho}! Que bom que ocê veio, sô.',
  'Tô ficando velho pra lida. Vou morar na vila e reparti a terra entre os sobrinhos.',
  'Esse pedaço aqui agora é seu. Tá largado, mas a terra é boa, uai.',
  'Só falta dar um nome pro sítio. Assina aqui na escritura.',
]
export const UNCLE_BEFORE_DRAW = 'Agora vamos ver que chão te coube...'
export const NEPHEW_WORD: Record<CharacterBody, string> = { homem: 'sobrinho', mulher: 'sobrinha' }

/** Character creation: the rows of the options panel, in order. */
export type CharacterOption = 'corpo' | 'pele' | 'corte' | 'blusa' | 'parte-baixo' | WearSlot
export const CHARACTER_OPTION_LABEL: Record<CharacterOption, string> = {
  corpo: 'Corpo',
  pele: 'Tom de pele',
  blusa: 'Modelo',
  'parte-baixo': 'Peça',
  corte: 'Corte',
  /** The hair's colour (beside "Corte" on the hair step, so one word reads). */
  cabelo: 'Cor',
  barba: 'Barba',
  camisa: 'Camisa',
  calca: 'Calça',
  botas: 'Botas',
  chapeu: 'Chapéu',
}
export const BODY_LABEL: Record<CharacterBody, string> = { homem: 'Homem', mulher: 'Mulher' }
/** Skin tones: the base tone (no variant) first. */
export const TONE_SWATCH: Record<string, number> = { base: 0xd9a07a, morena: 0xb07a52, escura: 0x704c3c }
export const SWATCH_EDGE = 0x30140f
export const GARMENT_LABEL: Record<string, string> = {
  camisa: 'Camisa',
  'camisa-botoes': 'Botões',
  'blusa-alca': 'Alças',
  calca: 'Calça',
  saia: 'Saia',
}
/** Colour names of the wear variants (atelier variant ids); `base` is each item's own colour. */
export const WEAR_VARIANT_LABEL: Record<WearSlot, Record<string, string>> = {
  cabelo: {
    base: 'Castanho',
    loiro: 'Loiro',
    ruivo: 'Ruivo',
    grisalho: 'Grisalho',
    preto: 'Preto',
    'castanho-claro': 'Cast. claro',
    branco: 'Branco',
  },
  barba: { barba: 'Cheia', bigode: 'Bigode', cavanhaque: 'Cavanhaque' },
  camisa: {
    base: 'Vermelha',
    azul: 'Azul',
    verde: 'Verde',
    creme: 'Creme',
    preto: 'Preta',
    amarelo: 'Amarela',
    rosa: 'Rosa',
    lilas: 'Lilás',
  },
  calca: { base: 'Azul', marrom: 'Marrom', caqui: 'Cáqui', preto: 'Preta', 'verde-escuro': 'Pinho' },
  botas: { base: 'Escuras', claras: 'Claras' },
  chapeu: { base: 'Palha' },
}
export const NO_ITEM_LABEL = 'Sem'
/** The hair styles (atelier wear items) by name. */
export const HAIR_STYLE_LABEL: Record<string, string> = {
  'cabelo-curto': 'Curto',
  'cabelo-raspado': 'Raspado',
  'cabelo-topete': 'Topete',
  'cabelo-moicano': 'Moicano',
  'cabelo-longo': 'Longo',
  'cabelo-coque': 'Coque',
  'cabelo-chanel': 'Chanel',
  'cabelo-militar': 'Militar',
  'cabelo-maria-chiquinha': 'Maria-chiquinha',
  [BALD_STYLE]: 'Careca',
}

/**
 * The hen of the loading screen (atelier character `galinha`, art/characters/galinha.json): she walks along the
 * loading bar after the straw's edge, hurries when far behind, and pecks at the straw (specks pop at her beak) while
 * the loading waits, then keeps pecking at the bar's end.
 */
export const LOADING_HEN = {
  textureKey: 'personagem_galinha',
  textureFile: 'personagens/galinha.png',
  atlasFile: 'personagens/galinha.json',
  walkTag: 'walk-right',
  runTag: 'correr-right',
  peckTag: 'ciscar-right',
  /**
   * Caught up with the straw she rests in a loop of cycles (ms each): pecking, then looking around, so a long wait
   * never shows her frozen.
   */
  rest: [
    { tag: 'ciscar-right', ms: 1800 },
    { tag: 'idle-right', ms: 1400 },
  ] as readonly { tag: string; ms: number }[],
  /** The sheet's event on the frames her beak hits the straw, and the point at her beak's tip. */
  peckEvent: 'bica',
  beakPoint: 'bico',
  /** How she follows the straw's edge (ui/henPace.ts): her walk matches her stride; behind it she keeps up with the progress. */
  gait: { walkPxPerSecond: atDensity(22), catchUpPerSecond: 8, maxHurry: 3, arrivePx: atDensity(2) },
  /** From this hurry on she runs (the run cycle's stride is this much longer than the walk's). */
  runFromHurry: 1.6,
  runStride: 1.5,
  /** She stands this far behind the straw's edge (her beak reaches it). */
  behindEdgePx: atDensity(6),
  /** Her feet on the bar's top edge, this far down into the wood (it reads as standing on it). */
  footIntoBarPx: atDensity(1),
} as const

/** The straw specks at the hen's beak (atelier effect `cisco`): its canvas and the point that goes on the beak. */
export const STRAW_SPECKS = {
  key: 'efeito_cisco',
  textureFile: 'efeitos/cisco.png',
  atlasFile: 'efeitos/cisco.json',
  canvas: [20, 16],
  origin: [10, 13],
  pool: 2,
} as const

/**
 * The straw in the loading bar is cut in rows this many px tall, each reaching a little past the edge or short of it
 * (in px, by row from the top), so the edge the hen chases is ragged straw, not a ruled line.
 */
export const STRAW_EDGE = {
  rowPx: atDensity(1),
  reach: [0, 2, 1, 3, 1, 0, 2, 1] as readonly number[],
} as const
