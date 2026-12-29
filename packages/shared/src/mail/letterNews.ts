import { HORSE_ID, type HorseId } from '../constants/horses'
import type { ForgeTool } from '../constants/tools'
import { horseSheet } from '../horses/horses'
import { itemInfo } from '../items'
import type { Letter, Parcel } from '../player/PlayerDoc'
import { forgedToolName } from '../village/toolNames'
import { VILLAGE_NPC } from '../village/villageNpcs'
import { TOOL_LETTERS, UNLOCK, type BuildingUnlock, type UnlockId } from './letters'

/** The words of a letter's news (pt-BR), the same on its paper and in the phone's notification. */
export const LETTER_NEWS = {
  order: (name: string, qty: number) => name + ' ×' + qty,
  pending: (n: number) => (n === 1 ? '1 pendente' : n + ' pendentes'),
  orders: (n: number) => n + ' pedidos',
  mine: 'A boca da mina lá no Morro tá destrancada pra você. Leva a picareta.',
  forge: 'Aprendi a fazer {lista}.',
  recipes: 'Já vendo {lista}.',
  repair: 'Lembrei d{coisa}. Já dou jeito nela!',
  build: 'Já dá pra mexer com {lista}.',
  news: 'Tenho novidade: {lista}.',
  sneeze: 'Atchim!',
  animals: 'Desculpa. Tenho {lista} boas na banca, viu? Passa lá!',
  horses: 'Iiirrrí! Tem {lista} te esperando no estábulo, do lado do coreto, bicho!',
  /** Only a clue: neither the place nor its hours (Lucas 2026-12-29). */
  brejo: 'A água do rio baixou e apareceram umas pedras. Os sapos foram todos pra lá. Onde será que vai dar?',
  and: ' e ',
  plainLine: 'Uma carta pra você.',
} as const

/** "o pônei Robson". */
function horseName(id: HorseId): string {
  const { kind, name } = horseSheet(id)
  return `o ${kind.toLowerCase()} ${name}`
}

const UNLOCK_NAMES: Readonly<Record<BuildingUnlock, string>> = {
  [UNLOCK.mina]: 'a entrada da mina',
  [UNLOCK.viveiro]: 'o viveiro',
  [UNLOCK.monjolo]: 'o monjolo',
  [UNLOCK.forno]: 'o forno a lenha',
  [UNLOCK.ponte]: 'a ponte',
  [UNLOCK.estufa]: 'a estufa',
  [UNLOCK.estufa4]: 'a estufa de 4 por 4',
  [UNLOCK.estufa5]: 'a estufa de 5 por 5',
  [UNLOCK.estacao]: 'a estação do tempo',
  [UNLOCK.pluviometro]: 'o pluviômetro da estação do tempo',
  [UNLOCK.higrometro]: 'o higrômetro da estação do tempo',
  [UNLOCK.bica]: 'a bica',
  [UNLOCK.bica4]: 'a bica de 4 fileiras',
  [UNLOCK.bicaAll]: 'a bica pra horta toda',
  [UNLOCK.galinheiro]: 'o galinheiro',
  [UNLOCK.galinhas]: 'galinhas',
  [UNLOCK.vacas]: 'vacas',
  [UNLOCK.cabras]: 'cabras',
  [UNLOCK.receitaMoedor]: 'a receita do moedor',
  [UNLOCK.receitaPrensa]: 'a receita da prensa',
  [UNLOCK.galinheiro8]: 'a ampliação do galinheiro para 8 galinhas',
  [UNLOCK.galinheiro12]: 'a ampliação do galinheiro para 12 galinhas',
  [UNLOCK.silo]: 'o silo',
  [UNLOCK.bancada]: 'a bancada',
  [UNLOCK.celeiro]: 'o celeiro',
  [UNLOCK.celeiro8]: 'a ampliação do celeiro para 8 animais',
  [UNLOCK.celeiro12]: 'a ampliação do celeiro para 12 animais',
  [UNLOCK.casinha]: 'a casinha do cachorro',
  [UNLOCK.cozinha]: 'a cozinha da casa',
  [UNLOCK.ponei]: horseName(HORSE_ID.pony),
  [UNLOCK.potro]: horseName(HORSE_ID.colt),
  [UNLOCK.mangalarga]: horseName(HORSE_ID.mangalarga),
  [UNLOCK.quartoDeMilha]: horseName(HORSE_ID.quarterHorse),
  [UNLOCK.apito]: 'um apito que chama o cavalo',
  [UNLOCK.brejo]: 'o Brejo do Sapo',
}

/** What an unlock is called inside a sentence. */
export function unlockName(id: UnlockId): string {
  const tool = TOOL_LETTERS.find(({ unlock }) => unlock === id)
  return tool ? forgedToolName(tool.tool, tool.tier).toLowerCase() : UNLOCK_NAMES[id as BuildingUnlock]
}

type ParcelItem = Pick<Parcel, 'itemId' | 'qty' | 'tier'>

/** The ordered thing's name; a forged tool has its tier's. */
export function parcelName({ itemId, tier }: ParcelItem): string {
  return tier === undefined ? itemInfo(itemId)!.name : forgedToolName(itemId as ForgeTool, tier)
}

/** "Isca boa ×5"; a forged tool has no count. */
export function parcelNews(parcel: ParcelItem): string {
  const name = parcelName(parcel)
  return parcel.tier === undefined ? LETTER_NEWS.order(name, parcel.qty) : name
}

/** "a", "a e b", "a, b e c". */
export function joinNews(parts: readonly string[]): string {
  if (parts.length <= 1) return parts[0] ?? ''
  return `${parts.slice(0, -1).join(', ')}${LETTER_NEWS.and}${parts.at(-1)}`
}

export type LetterNews = Pick<Letter, 'from' | 'unlocks' | 'attachments'>

/** One list for the Cartas preview or the current page. */
export function letterNews(letter: LetterNews): string {
  if (letter.attachments?.length) {
    const first = letter.attachments[0]!
    if (letter.attachments.length === 1) return parcelNews(first)
    const pending = letter.attachments.filter((row) => row.claimedAt === undefined).length
    return pending && pending < letter.attachments.length
      ? LETTER_NEWS.pending(pending)
      : LETTER_NEWS.orders(letter.attachments.length)
  }
  if (letter.unlocks.length === 0) return LETTER_NEWS.plainLine
  if (letter.unlocks.includes(UNLOCK.brejo)) return LETTER_NEWS.brejo
  const list = joinNews(letter.unlocks.map(unlockName))
  if (letter.from === VILLAGE_NPC.patricia) return LETTER_NEWS.animals.replace('{lista}', list)
  if (letter.from === VILLAGE_NPC.guilherme) return LETTER_NEWS.horses.replace('{lista}', list)
  if (letter.from === VILLAGE_NPC.cida) {
    const tools: string[] = []
    const recipes: string[] = []
    for (const id of letter.unlocks) {
      if (id === UNLOCK.mina) continue
      const names = id === UNLOCK.receitaMoedor || id === UNLOCK.receitaPrensa ? recipes : tools
      names.push(unlockName(id))
    }
    return [
      letter.unlocks.includes(UNLOCK.mina) && LETTER_NEWS.mine,
      tools.length && LETTER_NEWS.forge.replace('{lista}', joinNews(tools)),
      recipes.length && LETTER_NEWS.recipes.replace('{lista}', joinNews(recipes)),
    ]
      .filter(Boolean)
      .join(' ')
  }
  if (letter.from === VILLAGE_NPC.cedinho) {
    const [only] = letter.unlocks
    if (
      letter.unlocks.length === 1 &&
      (only === UNLOCK.casinha || only === UNLOCK.ponte || only === UNLOCK.estufa || only === UNLOCK.bica)
    ) {
      return LETTER_NEWS.repair.replace('{coisa}', list)
    }
    return LETTER_NEWS.build.replace('{lista}', list)
  }
  return LETTER_NEWS.news.replace('{lista}', list)
}
