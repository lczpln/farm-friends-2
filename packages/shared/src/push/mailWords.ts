import { UNLOCK } from '../mail/letters'
import { joinNews, LETTER_NEWS, letterNews, parcelName } from '../mail/letterNews'
import type { WaitingMail } from '../mail/waitingMail'
import type { Letter, Parcel, WaitingGift } from '../player/PlayerDoc'
import { NPCS } from '../npcs/npcs'
import type { VillageNpcId } from '../village/villageNpcs'
import type { PushWords } from './pushEvents'

/** Pictures of the client's `public/pwa/`. An iPhone always shows the game's own icon, so the words say who wrote. */
const MAIL_ICON = { letters: 'carta-192.png', gift: 'presente-192.png' } as const
const senderIcon = (npc: VillageNpcId) => `${npc}-192.png`

/** Past these many, only how many. */
const NAMED_PARCELS = 3
const NAMED_SENDERS = 3

const TEXT = {
  letterFrom: (sender: string) => `Carta ${sender}`,
  lettersCame: (n: number) => `Chegaram ${n} cartas`,
  letters: (n: number) => (n === 1 ? '1 carta' : `${n} cartas`),
  gifts: (n: number) => (n === 1 ? '1 presente' : `${n} presentes`),
  /** Reading the letter is what opens the mine, so the notification does not say it is open. */
  mine: 'Tenho notícia da mina lá no Morro. Vem ler!',
  orderCame: (what: string) => `Sua encomenda chegou: ${what}.`,
  ordersCame: (what: string) => `Suas encomendas chegaram: ${what}.`,
  manyOrders: (n: number) => `Suas ${n} encomendas chegaram.`,
  allFrom: (n: number, sender: string) => `${n === 2 ? 'As duas' : 'Todas'} são ${sender}.`,
  giftFrom: (name: string) => `Presente de ${name}`,
  giftsFrom: (n: number, name: string) => `${n} presentes de ${name}`,
  giftsInMail: (n: number) => `${n} presentes no correio`,
  /** What is inside stays a surprise (Lucas 2026-12-27). */
  surprise: (n: number) => `${n === 1 ? 'Tem um pacote' : `Tem ${n} pacotes`} no seu correio. O que será?`,
  others: (n: number) => `de mais ${n}`,
} as const

/** What the phone says of the mail that waits (Lucas 2026-12-27); null when none does. */
export function mailWords({ letters, gifts }: WaitingMail): PushWords | null {
  if (gifts.length === 0) return letters.length === 0 ? null : lettersWords(letters)
  if (letters.length === 0) return giftsWords(gifts)
  return {
    title: joinNews([TEXT.letters(letters.length), TEXT.gifts(gifts.length)]),
    body: sendersLine([...letters.map(ofNpc), ...gifts.map(ofFriend)]),
    icon: MAIL_ICON.letters,
  }
}

function lettersWords(letters: readonly Letter[]): PushWords {
  const [first] = letters
  const sender = ofNpc(first!)
  if (letters.length === 1)
    return { title: TEXT.letterFrom(sender), body: letterLine(first!), icon: senderIcon(first!.from) }
  const senders = new Set(letters.map(ofNpc))
  const title = TEXT.lettersCame(letters.length)
  return senders.size === 1
    ? { title, body: TEXT.allFrom(letters.length, sender), icon: senderIcon(first!.from) }
    : { title, body: sendersLine([...senders]), icon: MAIL_ICON.letters }
}

function giftsWords(gifts: readonly WaitingGift[]): PushWords {
  const n = gifts.length
  const { fromName } = gifts[0]!
  const icon = MAIL_ICON.gift
  if (n === 1) return { title: TEXT.giftFrom(fromName), body: TEXT.surprise(n), icon }
  return gifts.every((gift) => gift.fromId === gifts[0]!.fromId)
    ? { title: TEXT.giftsFrom(n, fromName), body: TEXT.surprise(n), icon }
    : { title: TEXT.giftsInMail(n), body: sendersLine(gifts.map(ofFriend)), icon }
}

function letterLine(letter: Letter): string {
  if (letter.championship) return letterNews(letter)
  if (letter.attachments) {
    const parcels = letter.attachments.filter((parcel) => parcel.claimedAt === undefined).map(parcelPhrase)
    if (parcels.length > NAMED_PARCELS) return TEXT.manyOrders(parcels.length)
    return (parcels.length === 1 ? TEXT.orderCame : TEXT.ordersCame)(joinNews(parcels))
  }
  if (letter.unlocks.includes(UNLOCK.mina)) return TEXT.mine
  return (letter.from === 'patricia' ? `${LETTER_NEWS.sneeze} ` : '') + letterNews(letter)
}

/** "enxada de cobre", "2 barras de cobre", "5 iscas boas": as one says it, not as a list shows it. */
export function parcelPhrase(parcel: Parcel): string {
  const name = parcelName(parcel).toLowerCase()
  return parcel.qty === 1 ? name : `${parcel.qty} ${plural(name)}`
}

/** All that is ordered takes an "s" on each word before "de" (`mailPush.test.ts` goes through the lot). */
function plural(name: string): string {
  const [thing, ...of] = name.split(' de ')
  return [thing!.replaceAll(/(?= |$)/g, 's'), ...of].join(' de ')
}

/** "da Ana", "do Tio Cedinho". */
function ofNpc({ from }: Pick<Letter, 'from'>): string {
  const { name, look } = NPCS[from]
  return `${look.body === 'homem' ? 'do' : 'da'} ${name}`
}

const ofFriend = ({ fromName }: WaitingGift): string => `de ${fromName}`

/** "Da Ana, da Dona Cida e de Bia." */
function sendersLine(all: readonly string[]): string {
  const senders = [...new Set(all)]
  const named = senders.length > NAMED_SENDERS ? senders.slice(0, NAMED_SENDERS - 1) : senders
  const rest = senders.length - named.length
  const line = joinNews(rest > 0 ? [...named, TEXT.others(rest)] : named)
  return `${line[0]!.toUpperCase()}${line.slice(1)}.`
}
