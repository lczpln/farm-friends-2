import { atDensity, SECOND_MS } from '@ff2/shared'
import { UNFRIEND_PAPER } from './friends'

/** The player's answer to notifications, kept on the device they would come to. */
export const PUSH_CHOICE_STORAGE_KEY = 'ff2-notificacoes'
/** The news they turned off there. */
export const PUSH_MUTED_STORAGE_KEY = 'ff2-notificacoes-sem'
/** The game opens without asking when the server takes longer than this to say it can notify. */
export const PUSH_KEY_TIMEOUT_MS = 4 * SECOND_MS

/** The question as the game opens: the unfriend paper's look, wide enough for its lines. */
export const ALERTS_ASK_PAPER = {
  ...UNFRIEND_PAPER,
  width: atDensity(156),
  yesButton: { w: atDensity(48), h: atDensity(20) },
} as const

export const ALERTS_TEXT = {
  ask: {
    lines: ['Quer receber notificações', 'da sua fazenda quando', 'estiver fora do jogo?'],
    no: 'Não',
    yes: 'Quero',
  },
  /** An iPhone playing in the browser. */
  install: {
    lines: ['Para receber notificações', 'no iPhone, adicione o jogo', 'à Tela de Início'],
    yes: 'Entendi',
  },
  /** The switch in Configurações, and what to do where it can't be turned on. */
  setting: 'Notificações',
  /** Under it while it is on: news with a switch of its own. */
  harvests: 'Colheitas',
  hint: {
    install: 'Adicione o jogo à\nTela de Início',
    blocked: 'Libere nos ajustes\ndo aparelho',
  },
} as const
