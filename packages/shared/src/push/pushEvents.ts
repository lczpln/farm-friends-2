import { DAY_MS, HOUR_MS, MINUTE_MS } from '../constants/time'

/** What the game may tell a player on their phone while they are away. */
export const PUSH_EVENT = {
  /** The guard dog barks: somebody started to rob the farm. */
  dogBark: 'dog-bark',
  /** Letters or gifts in the mailbox (`mailWords`). */
  mail: 'mail',
  /** Something a friend could take is ready on the farm (`harvestWords`). */
  harvest: 'harvest',
  /** Tio Cedinho's job on the farm: a friend helped, or it is done (`buildWords`). */
  build: 'build',
  /** A visitor knocks on the farmhouse door (`knockWords`). */
  knock: 'knock',
  /** A dish is ready in the oven or on the stove (`cookingWords`). */
  cooking: 'cooking',
  /** A friend threw good luck powder on the plants (`luckWords`). */
  luck: 'luck',
} as const
export type PushEvent = (typeof PUSH_EVENT)[keyof typeof PUSH_EVENT]

/** One notification as the service worker shows it. */
export interface PushMessage {
  title: string
  body: string
  /** The picture, a file of the client's `public/pwa/`. */
  icon: string
  /** A newer notification with the same tag takes the older one's place on the phone. */
  tag: PushEvent
}

/** What one piece of news may say in its own way. */
export type PushWords = Pick<PushMessage, 'title' | 'body' | 'icon'>

export interface PushSheet {
  message: PushMessage
  /** How long the push service keeps it for a phone that is off: past this it is old news. */
  keepMs: number
  /** Whether it is worth waking the phone for at once. */
  urgent: boolean
  /** The same news about the same thing is not told again within this time. */
  quietMs: number
}

/** Every notification of the game. A new one is a line in `PUSH_EVENT`, its sheet here and a `push.tell` where it happens. */
export const PUSH_SHEETS: Readonly<Record<PushEvent, PushSheet>> = {
  [PUSH_EVENT.dogBark]: {
    message: {
      title: 'Au! Au! Au!',
      body: 'Tem alguém roubando a sua fazenda!',
      icon: 'cachorro-192.png',
      tag: PUSH_EVENT.dogBark,
    },
    keepMs: HOUR_MS,
    urgent: true,
    quietMs: 10 * MINUTE_MS,
  },
  [PUSH_EVENT.mail]: {
    // Each delivery brings its own words (`mailWords`).
    message: { title: 'Correio', body: 'Chegou carta para você.', icon: 'carta-192.png', tag: PUSH_EVENT.mail },
    keepMs: DAY_MS,
    urgent: false,
    // Every notification tells all the mail that waits, so a newer one is never old news.
    quietMs: 0,
  },
  [PUSH_EVENT.harvest]: {
    // Each harvest brings its own words (`harvestWords`).
    message: {
      title: 'Hora de colher!',
      body: 'Tem coisa pronta na sua fazenda.',
      icon: 'colheita-192.png',
      tag: PUSH_EVENT.harvest,
    },
    keepMs: 6 * HOUR_MS,
    // It races a thief.
    urgent: true,
    // How often is `HARVEST_ALERT`'s to say.
    quietMs: 0,
  },
  [PUSH_EVENT.build]: {
    // Each job brings its own words (`buildHelpWords`, `buildReadyWords`).
    message: { title: 'Obra', body: 'Tem novidade na sua obra.', icon: 'cedinho-192.png', tag: PUSH_EVENT.build },
    keepMs: DAY_MS,
    urgent: false,
    // One help or one job done is never the same news twice.
    quietMs: 0,
  },
  [PUSH_EVENT.knock]: {
    // Each knock says who is there (`knockWords`).
    message: {
      title: 'Toc, toc, toc!',
      body: 'Tem alguém batendo na sua porta.',
      icon: 'hen-192.png',
      tag: PUSH_EVENT.knock,
    },
    // Past this the visitor has most likely left.
    keepMs: 10 * MINUTE_MS,
    urgent: true,
    // Per visitor: one who keeps knocking rings the phone once.
    quietMs: 10 * MINUTE_MS,
  },
  [PUSH_EVENT.cooking]: {
    // Each dish brings its own words (`cookingWords`).
    message: {
      title: 'Comida no ponto!',
      body: 'Tem prato pronto na sua fazenda.',
      icon: 'comida-192.png',
      tag: PUSH_EVENT.cooking,
    },
    keepMs: 6 * HOUR_MS,
    // A battery-saving phone would hold it back, and the fire stands idle meanwhile.
    urgent: true,
    // `CookingPush` tells each dish once.
    quietMs: 0,
  },
  [PUSH_EVENT.luck]: {
    // Each one says which friend it was (`luckWords`).
    message: {
      title: 'Boa sorte!',
      body: 'Jogaram pozinho de boa sorte na sua horta!',
      icon: 'pozinho-192.png',
      tag: PUSH_EVENT.luck,
    },
    keepMs: DAY_MS,
    urgent: false,
    // Once per visit is the visit's to say (`TheftVisit.luckTold`).
    quietMs: 0,
  },
}
