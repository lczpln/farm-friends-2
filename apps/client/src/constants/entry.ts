/**
 * The entry screens (title, login, character creation, farm creation): layout in art px of the game canvas, timings,
 * colours and every text the player reads (pt-BR). Pictures are in constants/entryArt.ts.
 */
import {
  atDensity,
  BALD_STYLE,
  type Biome,
  type CharacterBody,
  type ClothesColour,
  type FarmNameProblem,
  type WearSlot,
} from '@ff2/shared'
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
/** The school hand on the deed (#710): the farm's name in the big one, a signature or a long name in the small one. */
export const DEED_NAME_FONT_KEY = 'fonte_escritura'
export const DEED_NAME_FONT_INFO_KEY = 'fonte_escritura_info'
export const SIGNATURE_FONT_KEY = 'fonte_assinatura'
export const SIGNATURE_FONT_INFO_KEY = 'fonte_assinatura_info'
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
  /** Title screen: the loading bar / the "tap" line, measured from the bottom. */
  titlePromptFromBottom: atDensity(46),
  buttonGap: atDensity(6),
  /** Login: the buttons sit this far up from the bottom. */
  loginButtonsFromBottom: atDensity(40),
  /** The Google button alone (every real player's login) goes lower. */
  loginButtonAloneFromBottom: atDensity(24),
  /** The top row, in the upright opening picture, of the flower box and hay the button must stand clear of. */
  loginPropsTop: atDensity(363),
  /** Between the notice's paper and the button under it. */
  loginNoticeGap: atDensity(3),
  /** Character creation. */
  bannerTop: atDensity(8),
  /**
   * The farmer is the game's own drawing, blown up by a whole number, so the player sees what they will play (Lucas
   * 2026-12-23; before, a finer portrait).
   */
  previewScale: 3,
  /** The turn arrows stand beside the farmer's knees, near the thumb (Lucas 2026-12-10), not by its head. */
  turnButtonOffsetX: atDensity(38),
  turnButtonAboveFoot: atDensity(20),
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

/** Turning the farmer on the character screen: a finger dragged `stepPx` across it is one facing. */
export const PREVIEW_DRAG = {
  stepPx: atDensity(14),
  /** Where a drag turns the farmer: this box stands on its feet, centred. */
  area: { width: atDensity(40), height: atDensity(52) },
} as const

/**
 * A new body, hair or garment on the character screen (Lucas 2026-12-24, instead of a hop): the farmer turns once on
 * the spot, dressing while the back shows. Each facing stands for `stepMs`, the last ones longer as the turn settles.
 */
export const LOOK_TURN = {
  stepMs: 36,
  /** The facings before the last, the one nearest the end first. */
  settleMs: [66, 54, 44],
  /** A pick made during a turn takes what is left of it, and a whole turn more when less than this is left. */
  leastSteps: 3,
} as const

/**
 * Another colour of the same thing runs down the part of the standing farmer it changes, like paint, at an even pace:
 * `rows` of its drawing over the foot (top, bottom; art px of the game's own sheets, at every facing: long hair falls
 * to the back, a shirt ends over the trousers) in `ms`, slow enough to be seen running (critic 2026-12-24).
 */
export const LOOK_SWEEP = {
  whole: { rows: [52, -4], ms: 300 },
  head: { rows: [52, 16], ms: 240 },
  chest: { rows: [28, 7], ms: 170 },
  legs: { rows: [18, -2], ms: 170 },
  feet: { rows: [8, -4], ms: 130 },
} as const satisfies Record<string, { rows: readonly [number, number]; ms: number }>
export type LookPart = keyof typeof LOOK_SWEEP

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

/**
 * On a screen wider than the backdrop's picture, its sky and ground go on to both sides, mirrored, with only these wild
 * pieces on them (no second house or fence), none this close to the picture's edge (a mirrored pair would show) or
 * to the screen's (it would be cut).
 */
export const BACKDROP_SIDES = {
  pieces: /^(arvore|pinheiro|arbusto|capim|tufo|flor|mato)/,
  clearOfEdge: atDensity(55),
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

/**
 * The biome draw (#710): `spins` pictures go by, each wait `stepGrowth` longer than the last, with a tick that falls
 * `tickFall` semitones in all. Then the drawn card lands with a chord and bounces, and Tio Cedinho waits for the chord
 * to ring before he speaks.
 */
export const BIOME_DRAW = {
  spins: 12,
  firstStepMs: 60,
  stepGrowth: 1.18,
  tickFall: 1,
  bounce: { from: 1.08, low: 0.97, sinkMs: 120, settleMs: 180 },
  /** One thing at a time after the card: its name, then its good and bad sides, then Tio Cedinho. */
  nameAfterMs: 120,
  noteAfterMs: 350,
  uncleAfterMs: 1000,
} as const

/**
 * The menu's wood and paper as the farm creation's sheets use it (EntrySheet): the deed and the biome's reveal are the
 * same sheet, with the trail's sign for a title.
 */
export const ENTRY_SHEET = {
  width: atDensity(162),
  border: atDensity(3),
  padding: atDensity(6),
  corner: atDensity(8),
  sign: {
    minWidth: atDensity(104),
    height: atDensity(24),
    corner: atDensity(6),
    nameInset: atDensity(12),
    /** Keeps a "p" off the sign's lower line. */
    nameLift: atDensity(2),
  },
  unrollMs: 260,
  unrollOvershoot: 1.1,
} as const

/**
 * The sheet the biome is revealed on (RevealSheet). The sign hangs `signGap` under the picture, so its ornaments stand
 * on plain paper and never mix with what the picture shows.
 */
export const REVEAL_SHEET = {
  /** The dark line round the picture. */
  rim: atDensity(1),
  signGap: atDensity(16),
  signPopFrom: 0.7,
  signPopMs: 220,
  textGap: atDensity(4),
  textInset: atDensity(2),
  lineGap: atDensity(4),
  textMs: 160,
  /** Of the free room over the speech box, how much stays above the sheet: low enough to cover who stands behind it. */
  topShare: 0.65,
} as const

/**
 * The deed (DeedSheet): a document on the same sheet, inside a double ink line. The name is typed in the slot and, once
 * the server took it, a quill writes it on the line and the wax seal closes the deed.
 */
export const DEED_SHEET = {
  ink: 0x6d3027,
  /** The ink frame, from the paper's edge: a thick line, then a thin one `gap` further in. */
  frame: { inset: atDensity(3), gap: atDensity(2), thick: atDensity(1), thin: atDensity(1) / 2, alpha: 0.5 },
  /** From the sheet's top edge to the sign's. */
  signTop: atDensity(11),
  textGap: atDensity(6),
  textInset: atDensity(10),
  /** The slot's middle under the text's last line. */
  nameBelowText: atDensity(17),
  /** The line the name is written on: this far inside the sheet's edges and under the slot's middle. */
  line: { inset: atDensity(13), below: atDensity(9), alpha: 0.7 },
  messageBelow: atDensity(12),
  /** Under the name: Tio Cedinho's signature on the left, the seal's place on the right. */
  footBelowName: atDensity(42),
  signature: { x: -atDensity(32), lineWidth: atDensity(68), /** The letters' tails under the line. */ drop: 9 },
  /** The seal's middle; until it falls its place is a faint mark on the paper. */
  sealAt: { x: atDensity(44), y: -atDensity(5), markAlpha: 0.16 },
  /** From the foot's line to the sheet's bottom edge. */
  bottom: atDensity(25),
  /** It comes in rising this far. */
  rise: atDensity(8),
  inMs: 200,
} as const

/** The wax of the deed's seal, light to dark (art/pieces/lacre). */
export const WAX_COLOURS = [0xe06e57, 0xcb5443, 0x9f1b0f] as const

/** The quill writing the name on the deed, then the seal: about three seconds; a tap hurries the writing. */
export const DEED_SIGNING = {
  /** The quill's icon, and the texture its ink is painted into. */
  quillIcon: 'pena',
  inkKey: 'escritura-nome',
  slotFadeMs: 140,
  quillInMs: 260,
  quillFrom: { x: atDensity(40), y: atDensity(36) },
  /** The quill's point in its picture (shares of it). */
  quillPoint: { x: 0.08, y: 0.93 },
  /** Writing: so long per letter, a whole name never shorter or longer than this. */
  letterMs: 62,
  shortestMs: 700,
  longestMs: 1500,
  /** The scratch is heard once every so long. */
  scratchEveryMs: 95,
  quillOutMs: 200,
  /** The wax drops, the hand stamp winds up, slams, stays pressed a moment and comes off (Lucas 2026-12-24). */
  seal: {
    afterMs: 80,
    /** Reduced motion: the seal only fades in. */
    fadeMs: 160,
    wax: { fromScale: 0.2, ms: 170, restMs: 60 },
    /** `footY`: the middle of the stamp's face in its picture (share of the height), what lands on the wax. */
    stamp: {
      footY: 0.92,
      /** It lands this far under the wax's middle: its face is seen from the side, the seal from above. */
      landBelow: atDensity(3),
      from: { x: atDensity(8), y: -atDensity(22) },
      /** Held up, nearer to the eye. */
      scale: 1.4,
      angle: 16,
      windUp: { y: atDensity(9), ms: 240, fadeMs: 70 },
      slamMs: 85,
    },
    blow: {
      squash: { x: 1.14, y: 0.84, ms: 55 },
      /** The sheet dips `px` and rattles `sidePx` sideways, each fading out over its half swings. */
      jolt: { px: atDensity(5), halfSwings: 3, sidePx: atDensity(2), sideSwings: 7, ms: 260 },
      buzzMs: 30,
    },
    /** Drops from the seal's edge out to `reach` further, `flat` as high as wide. */
    spatter: {
      drops: 18,
      from: atDensity(9),
      reach: atDensity(16),
      flat: 0.8,
      size: [6, 3, 4, 3, 2],
      flyMs: 210,
      fadeAfterMs: 520,
      fadeMs: 260,
    },
    lift: { pressedMs: 260, to: { x: atDensity(8), y: -atDensity(34) }, angle: 10, ms: 230 },
  },
  /** The sealed deed stays to be looked at. */
  holdMs: 1200,
  /** How much faster the writing (or the last look) goes after a tap; the seal always falls at its own pace. */
  hurry: 4,
} as const

/**
 * One colour per biome for what bursts out as it lands (#710), each the hue of something in its own picture on the
 * card, light enough to show over the dimmed farm.
 */
export const BIOME_TINT: Record<Biome, number> = {
  /** The river's sky and water. */
  rio: 0x8fd0e6,
  /** The crowns' lit leaves. */
  mata: 0xbabd8c,
  /** The far mountains. */
  serra: 0xb3a7e0,
  /** The corn's tassels. */
  campo: 0xe8b86c,
}

/** The light round the card as it lands: `reach` in density-1 art px, dithered in `levels` steps. */
export const CARD_GLOW = { key: 'bioma-brilho', reach: 10, levels: 5, maxAlpha: 0.9, fadeMs: 600 } as const

/**
 * The leaves that fly out from behind the card (burstFrom), all gone within 1.1 s: `inset` hides them behind the frame
 * at first. Those of the top fan out up to `fan` (radians) from straight up and go `reach` past the frame; `sideShare`
 * of each side, from the top, throws some `sideOut` outwards and `sideRise` up. Each sinks by `fall` at the end.
 */
export const BIOME_BURST = {
  count: 19,
  heightStride: 7,
  sideShare: 0.5,
  inset: atDensity(9),
  sideOut: [atDensity(12), atDensity(20)],
  sideRise: [atDensity(4), atDensity(24)],
  reach: [atDensity(6), atDensity(38)],
  fan: 0.8,
  fall: [atDensity(3), atDensity(8)],
  staggerMs: 80,
  flyMs: [760, 1020],
  /** The share of its flight a leaf rises for; it sinks for the rest. */
  riseShare: 0.62,
  fadeMs: 260,
} as const

/**
 * The burst's leaf (drawLeaf), the one of the farm's tree crowns, painted in code at the art's own px so that one tint
 * gives it any biome's colour. `lengths` are its two sizes in art px; `shape` are shares of its length and width.
 */
export const BURST_LEAF = {
  key: 'bioma-folha',
  lengths: [13, 9],
  widthShare: 0.92,
  frames: 12,
  frameRate: 14,
  /** Room round the leaf in its cell for the outline and the stem. */
  margin: 2,
  shape: { shoulder: 0.34, notch: 0.14, notchHalf: 0.45, round: 0.26, taper: 1.35 },
  stemFrom: -0.16,
  ribHalfWidth: 0.6,
  /** Narrower than this (half its width in px) it shows no rib. */
  ribFrom: 2.5,
  /** The least it shows of its width, edge on: any thinner and the small one breaks into dots. */
  edgeOn: 0.2,
  tilt: 0.35,
  rock: 0.6,
  /** Shares of the tint. The outline stops well short of black, which read as soot over the dimmed farm. */
  tones: { lit: 1, shade: 0.82, rib: 0.62, outline: 0.4 },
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
/**
 * Character creation in steps (Lucas 2026-12-10): each step's title on the banner and the rows it picks. The name
 * is asked on the first step, which only moves on with a valid name; "Sortear" (from the second) rolls the step's rows.
 */
export const CHARACTER_STEPS = [
  { title: 'Quem é você?', panel: 'body', rows: ['corpo'], hatOff: false },
  // the hat comes off while the hair is picked: it would hide the cut
  { title: 'Rosto e cabelo', panel: 'face', rows: ['corte', 'cabelo', 'pele', 'barba', 'oculos'], hatOff: true },
  {
    title: 'Roupas',
    panel: 'clothes',
    rows: ['blusa', 'camisa', 'parte-baixo', 'calca', 'botas', 'chapeu', 'cor-chapeu'],
    hatOff: false,
  },
] as const satisfies readonly {
  title: string
  /** What its paper offers (scenes/entry/character). */
  panel: 'body' | 'face' | 'clothes'
  rows: readonly CharacterOption[]
  hatOff: boolean
}[]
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
  deedTitle: 'Escritura',
  /** What the deed says, over the name's line: "que" right after "terra", so the name is never taken for the niece's. */
  deedText: 'Eu, Tio Cedinho, passo {pro sobrinho} esta terra, que vai se chamar:',
  deedSigner: 'Tio Cedinho',
  deedPlaceholder: 'Sítio ...',
  characterNamePlaceholder: 'Seu nome',
  /** "Próximo" pressed with no name at all. */
  nameMissing: 'Escreva seu nome',
  /** The dice button's label (scripted checks press it by this). */
  randomLook: 'Sortear',
  nameTaken: 'Esse nome já tem dono',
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
/** The same on the deed. */
export const TO_NEPHEW: Record<CharacterBody, string> = { homem: 'pro meu sobrinho', mulher: 'pra minha sobrinha' }

/** Character creation: the rows of the options panel, in order. */
export type CharacterOption = 'corpo' | 'pele' | 'corte' | 'blusa' | 'parte-baixo' | 'cor-chapeu' | WearSlot
export const CHARACTER_OPTION_LABEL: Record<CharacterOption, string> = {
  corpo: 'Corpo',
  pele: 'Pele',
  blusa: 'Modelo',
  'parte-baixo': 'Peça',
  corte: 'Corte',
  /** The hair's colour (beside "Corte" on the hair step, so one word reads). */
  cabelo: 'Cor',
  barba: 'Barba',
  oculos: 'Óculos',
  camisa: 'Camisa',
  calca: 'Calça',
  botas: 'Botas',
  chapeu: 'Chapéu',
  'cor-chapeu': 'Cor do chapéu',
}
export const BODY_LABEL: Record<CharacterBody, string> = { homem: 'Homem', mulher: 'Mulher' }
export const GARMENT_LABEL: Record<string, string> = {
  camisa: 'Camisa',
  'camisa-botoes': 'Botões',
  'camisa-xadrez': 'Xadrez',
  'camisa-listrada': 'Listras',
  'blusa-alca': 'Alças',
  'blusa-bufante': 'Bufante',
  vestido: 'Vestido',
  calca: 'Calça',
  shorts: 'Shorts',
  saia: 'Saia',
  'saia-longa': 'Saia longa',
}
/** The swatch of each colour of clothes, boots and hats: the palette colour its variants are drawn in. */
const CLOTHES_COLOUR_VALUE: Record<ClothesColour, number> = {
  vermelho: 0xc0473a,
  laranja: 0xd97a2e,
  amarelo: 0xe2b53c,
  creme: 0xddd3bf,
  branca: 0xfaf4ea,
  rosa: 0xed687e,
  lilas: 0xb88cc0,
  roxo: 0x5c3a62,
  azul: 0x566070,
  jeans: 0x3a6a8a,
  verde: 0x587040,
  'verde-escuro': 0x34482a,
  caqui: 0x9a8762,
  couro: 0xae6331,
  marrom: 0x7f4430,
  preto: 0x2a2b30,
}
/**
 * Colour options use a swatch from the art's palette. Style and equipment choices keep their names. "base" is the
 * original variant.
 */
export const OPTION_VALUE: Record<WearSlot | 'pele' | 'cor-chapeu', Record<string, string | number>> = {
  pele: { clara: 0xecc0a0, base: 0xd9a07a, morena: 0xb07a52, escura: 0x704c3c, retinta: 0x53342c },
  cabelo: {
    base: 0x533629,
    loiro: 0xecbb75,
    ruivo: 0xa05d46,
    grisalho: 0x786a6a,
    preto: 0x212227,
    'castanho-claro': 0xb5906e,
    branco: 0xfef6e9,
  },
  barba: { barba: 'Cheia', 'barba-longa': 'Longa', bigode: 'Bigode', cavanhaque: 'Cavanhaque' },
  oculos: { 'oculos-grau': 'De grau' },
  camisa: CLOTHES_COLOUR_VALUE,
  calca: CLOTHES_COLOUR_VALUE,
  botas: CLOTHES_COLOUR_VALUE,
  'cor-chapeu': CLOTHES_COLOUR_VALUE,
  chapeu: { chapeu: 'Palha', 'chapeu-pescador': 'Pescador', bone: 'Boné', boina: 'Boina', lenco: 'Lenço' },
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
  'cabelo-maria-chiquinha': 'Chiquinha',
  'cabelo-repartido': 'Repartido',
  'cabelo-espetado': 'Espetado',
  'cabelo-surfista': 'Surfista',
  'cabelo-mullet': 'Mullet',
  'cabelo-cachos': 'Cachos',
  'cabelo-black-power': 'Black power',
  'cabelo-dreads': 'Dreads',
  'cabelo-trancas': 'Tranças',
  'cabelo-rabo-de-cavalo': 'Rabo de cavalo',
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
