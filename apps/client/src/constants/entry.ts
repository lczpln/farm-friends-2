/**
 * The entry screens (title, login, character creation, farm creation): layout in art px of the game canvas, timings,
 * colours and every text the player reads (pt-BR). Pictures are in constants/entryArt.ts.
 */
import type { Biome, CharacterBody, FarmNameProblem, WearSlot } from '@ff2/shared'

/** Query flag that shows the entry screens even with ?debug or ?perf (which skip them straight to the farm). */
export const ENTRY_QUERY_FLAG = 'entrada'

/** Font texture keys (atelier fonts registered as bitmap fonts). The label font is the M1 one. */
export const HUD_FONT_KEY = 'fonte_hud'
export const HUD_FONT_INFO_KEY = 'fonte_hud_info'
export const ICONS_KEY = 'icones'
export const ICONS_INFO_KEY = 'icones_info'

/** Above the backdrop, the characters and every widget. */
export const ENTRY_DEPTH = {
  backdrop: 0,
  characters: 10,
  widgets: 100,
  overlay: 200,
} as const

export const LAYOUT = {
  /** Space kept free at every screen edge. */
  margin: 6,
  logoTop: 14,
  /** Title screen: the loading bar / the "tap" line, measured from the bottom. */
  titlePromptFromBottom: 46,
  buttonGap: 6,
  /** Login: the buttons sit this far up from the bottom. */
  loginButtonsFromBottom: 40,
  /** Character creation. */
  bannerTop: 8,
  previewFoot: 98,
  previewScale: 2,
  turnButtonOffsetX: 46,
  optionRowHeight: 16,
  optionLabelX: 10,
  optionValueX: 110,
  optionArrowOffset: 40,
  panelGap: 6,
  /** Farm creation: where the two characters stand on the backdrop (art px from its top-left). */
  uncleFoot: { x: 92, y: 206 },
  playerFoot: { x: 118, y: 218 },
  dialogFromBottom: 6,
  dialogPadding: 7,
  deedTitleTop: 10,
  deedFieldTop: 56,
  /** The "Nome do sítio:" line's top, above the field's middle. */
  deedLabelAbove: 24,
  deedMessageTop: 72,
  cardTop: 40,
  cardPictureInset: 6,
  cardTextGap: 6,
  textLineGap: 2,
} as const

/** The title screen's backdrop is drawn from this art row at the top of the screen, so the house sits high. */
export const TITLE_BACKDROP_TOP = 0

export const TIMING = {
  promptBlinkMs: 600,
  buttonPressMs: 80,
  typewriterCharMs: 28,
  fadeMs: 250,
  /** The biome draw: pictures flash by, slowing down, then the drawn one lands. */
  drawSpinSteps: 12,
  drawFirstStepMs: 60,
  drawStepGrowth: 1.18,
  revealPopMs: 220,
  turnPreviewMs: 900,
} as const

/** Palette colours (art/projeto.json) used in code: the loading bar fill and the error text tint. */
export const COLOUR = {
  barFill: 0xc89a4a, // @palha
  barFillLight: 0xe2b53c, // @milho
  fadeBlack: 0x000000,
} as const
export const PRESSED_TINT = 0xd8c8b0
export const DISABLED_ALPHA = 0.5

/** Every text of the entry screens (pt-BR, Minas speech for Tio Cedinho). */
export const ENTRY_TEXT = {
  loading: 'Carregando...',
  tapToStart: 'Toque para começar',
  googleSignIn: 'Entrar com Google',
  devSignIn: 'Entrar sem conta (dev)',
  signingIn: 'Entrando...',
  signInFailed: 'Não deu para entrar. Tente de novo.',
  characterTitle: 'Seu personagem',
  ready: 'Pronto',
  next: 'Continuar',
  sign: 'Assinar',
  start: 'Começar',
  saving: 'Salvando...',
  saveFailed: 'Não deu para salvar. Tente de novo.',
  deedTitle: 'Escritura do Sítio',
  deedLabel: 'Nome do sítio:',
  deedPlaceholder: 'Sítio ...',
  biomeTitle: 'Seu chão é',
  uncleName: 'Tio Cedinho',
  advantage: '+',
  drawback: '-',
} as const

export const FARM_NAME_PROBLEM_TEXT: Record<FarmNameProblem, string> = {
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

export const BIOME_TEXT: Record<Biome, { name: string; advantage: string; drawback: string; uncle: string }> = {
  rio: {
    name: 'Beira do rio',
    advantage: 'Peixe no quintal, terra molhada.',
    drawback: 'Pouca madeira e pouca terra seca.',
    uncle: 'Beira do rio! Água não falta, sô.',
  },
  mata: {
    name: 'Mata',
    advantage: 'Madeira de sobra, café na sombra.',
    drawback: 'Muito mato pra roçar.',
    uncle: 'Mata fechada! Machado vai trabalhar.',
  },
  serra: {
    name: 'Serra',
    advantage: 'Pedra de sobra, café da serra.',
    drawback: 'Chão inclinado, água difícil.',
    uncle: 'Serra! Vista bonita e pedra à vontade.',
  },
  campo: {
    name: 'Campo',
    advantage: 'Muita terra plana pro milho.',
    drawback: 'Seco, sem madeira e sem peixe.',
    uncle: 'Campo aberto! Dá milho que é uma beleza.',
  },
}

/** Character creation: the rows of the options panel, in order. */
export type CharacterOption = 'corpo' | 'pele' | WearSlot
export const CHARACTER_OPTION_LABEL: Record<CharacterOption, string> = {
  corpo: 'Corpo',
  pele: 'Pele',
  cabelo: 'Cabelo',
  camisa: 'Camisa',
  calca: 'Calça',
  botas: 'Botas',
  chapeu: 'Chapéu',
}
export const BODY_LABEL: Record<CharacterBody, string> = { homem: 'Homem', mulher: 'Mulher' }
/** Skin tones: the base tone (no variant) first. */
export const TONE_LABEL = { base: 'Clara', morena: 'Morena', escura: 'Escura' } as const
/** Colour names of the wear variants (atelier variant ids); `base` is each item's own colour. */
export const WEAR_VARIANT_LABEL: Record<WearSlot, Record<string, string>> = {
  cabelo: { base: 'Castanho', loiro: 'Loiro', ruivo: 'Ruivo', grisalho: 'Grisalho' },
  camisa: { base: 'Vermelha', azul: 'Azul', verde: 'Verde', creme: 'Creme' },
  calca: { base: 'Azul', marrom: 'Marrom', caqui: 'Cáqui' },
  botas: { base: 'Escuras', claras: 'Claras' },
  chapeu: { base: 'Palha' },
}
export const NO_ITEM_LABEL = 'Sem'
