import { SECOND_MS } from '@ff2/shared'

/** Server clock sync: samples per burst, their spacing, and how often a burst runs. */
export const CLOCK_SYNC = { samples: 5, spacingMs: 200, everyMs: 30 * SECOND_MS } as const

/** Remote farmers are drawn this far in the past, so there are always two positions to move between (ms). */
export const REMOTE_DELAY_MS = 100

/**
 * How another player's places are played back. `stepMs`: a first step after a rest took this long. `catchUpShare`: how
 * much faster than time they go to be back in step once their work is over.
 */
export const FIGURE_TRACK = { stepMs: 100, catchUpShare: 0.25 } as const

/** Positions closer than this are the same for sending (tiles). */
export const POSITION_EPSILON_TILES = 0.001

/** A single round trip on an existing socket, shorter than joining and receiving a full farm. */
export const RESUME_PING_TIMEOUT_MS = 4 * SECOND_MS

/** Backoff only after a failed join. A confirmed seat loss starts recovery immediately. */
export const RECONNECT_AFTER_MS = 2 * SECOND_MS

/**
 * Messages Colyseus keeps while the connection is down, to send on reconnecting: none. Its queue drops the oldest
 * past its cap, which could lose a command but send a later one; the owner session sends again every unanswered
 * command, in order, once the server's doc says which it took.
 */
export const QUEUED_WHILE_DROPPED = 0

/** A dev build visits another farm with `?visitar=<farm name>` (Lucas, 2026-12-07: visits are dev only in M3). */
export const VISIT_PARAM = 'visitar'
/** A dev build starts the owner on a ground point with `?inicio=<u>,<v>` (scripted checks, Lucas 2026-12-11). */
export const DEV_START_PARAM = 'inicio'
/** A dev build starts the owner at a Nível and with some réis: `?nivel=5&reis=500` (Lucas, 2026-12-15). */
export const DEV_LEVEL_PARAM = 'nivel'
export const DEV_REIS_PARAM = 'reis'
/** Dev-login builds: the hoe's and the can's tiers, `enxada:1,regador:3` (#401). */
export const DEV_TIERS_PARAM = 'ferramentas'
/** A dev build starts with these in the Bolsa: `?bolsa=lenha:30,pedra:10` (the carpentry's e2e, #273). */
export const DEV_ITEMS_PARAM = 'bolsa'
/** `?consertos=ponte:1`: repairs already done (#275). */
export const DEV_REPAIRS_PARAM = 'consertos'
/** `?pote=25`: so many hours away wait in the jar on the porch (#206), each time the page opens. */
export const DEV_JAR_PARAM = 'pote'
/** `?cavalo=ponei`: starts riding that horse, by its id (#888). */
export const DEV_HORSE_PARAM = 'cavalo'
/** A dev build has Tio Cedinho's letter about an unlock waiting in the mailbox: `?carta=galinheiro` (#289). */
export const DEV_LETTER_PARAM = 'carta'
/** Scripted checks (`?debug`) start past Tio Cedinho's tour (#137); `?debug&tour` keeps it, to check the tour itself. */
export const DEV_TOUR_PARAM = 'tour'
/** Dev-login builds: `?mina=6` puts the player in the mine, on that floor (#180), before the mine's mouth exists. */
export const DEV_MINE_PARAM = 'mina'

/** A page built for another protocol version says so on the loading sign for this long, then reloads (#164). */
export const UPDATING = { text: 'Atualizando...', reloadAfterMs: 800 } as const

/** What the farm says about its connection to the game server (pt-BR, in-game text). */
export const CONNECTION_TEXT = {
  connecting: 'Conectando...',
  /** Followed by dots that count. */
  reconnecting: 'Reconectando',
  /** The same on the loading screen's paper, in two lines. */
  failedOnPaper: 'Sem conexão.\nTentando de novo...',
  replaced: 'Aberta em outra aba',
  replacedHint: 'Feche esta aba ou jogue aqui.',
  takeBack: 'Jogar aqui',
} as const

/** How long the client waits for the room to answer a trip through a door before giving up (ms). */
export const TRAVEL_ANSWER_TIMEOUT_MS = 5 * SECOND_MS

/** How long the client waits for a newly joined room to send its initial doc/state before retrying (ms). */
export const JOIN_DOC_TIMEOUT_MS = 12 * SECOND_MS
