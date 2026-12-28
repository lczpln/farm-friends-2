import { isWorkAlmostDone } from '../builds/builds'
import { helperList } from '../builds/helperList'
import { readyWhen } from '../builds/workClock'
import { BUILD_ID, type BuildId } from '../constants/builds'
import { BARN_SIZES } from '../constants/barn'
import { COOP_SIZES } from '../constants/coop'
import { REPAIR_ID, type RepairId } from '../constants/repairs'
import { ESTUFA_SIDES } from '../maps/mapIds'
import type { Build, BuildWhat, EpochMs } from '../player/PlayerDoc'
import type { PushWords } from './pushEvents'

/** The builder says every piece of news about his jobs. */
const BUILDER_ICON = 'cedinho-192.png'

/** What a job is called: `o` its article, so "O silo ficou pronto" and "A obra do silo" both agree with it. */
interface WorkName {
  o: 'o' | 'a'
  name: string
}
interface WorkNews extends WorkName {
  /** What the player may do now. */
  opens: string
  /** An upgrade of something that stood already: what happened to it. */
  change?: 'cresceu' | 'melhorou'
}

const COOP: WorkName = { o: 'o', name: 'galinheiro' }
const BARN: WorkName = { o: 'o', name: 'celeiro' }
const hens = (size: number): WorkNews => ({ ...COOP, change: 'cresceu', opens: `Agora cabem ${size} galinhas.` })
const animals = (size: number): WorkNews => ({ ...BARN, change: 'cresceu', opens: `Agora cabem ${size} animais.` })

const BUILD_NEWS: Readonly<Record<BuildId, WorkNews>> = {
  [BUILD_ID.coop4]: { ...COOP, opens: `Cabem ${COOP_SIZES[0]} galinhas. A Patricia vende na vila.` },
  [BUILD_ID.coop8]: hens(COOP_SIZES[1]),
  [BUILD_ID.coop12]: hens(COOP_SIZES[2]),
  [BUILD_ID.silo]: { o: 'o', name: 'silo', opens: 'Com ração nele, os cochos se enchem toda noite.' },
  [BUILD_ID.barn4]: { ...BARN, opens: `Cabem ${BARN_SIZES[0]} animais, entre vacas e cabras.` },
  [BUILD_ID.barn8]: animals(BARN_SIZES[1]),
  [BUILD_ID.barn12]: animals(BARN_SIZES[2]),
  [BUILD_ID.workbench]: { o: 'a', name: 'bancada', opens: 'Já dá pra montar máquinas nela.' },
  [BUILD_ID.secondGarden]: { o: 'a', name: 'segunda horta', opens: 'Tem canteiro novo esperando semente.' },
}

const REPAIR_NAMES: Readonly<Record<RepairId, WorkName>> = {
  [REPAIR_ID.casinha]: { o: 'a', name: 'casinha' },
  [REPAIR_ID.ponte]: { o: 'a', name: 'ponte' },
  [REPAIR_ID.monjolo]: { o: 'o', name: 'monjolo' },
  [REPAIR_ID.forno]: { o: 'o', name: 'forno' },
  [REPAIR_ID.estufa]: { o: 'a', name: 'estufa' },
  [REPAIR_ID.engenho]: { o: 'o', name: 'engenho' },
  [REPAIR_ID.viveiro]: { o: 'o', name: 'viveiro' },
  [REPAIR_ID.bica]: { o: 'a', name: 'bica' },
  [REPAIR_ID.estacao]: { o: 'a', name: 'estação do tempo' },
  [REPAIR_ID.casa]: { o: 'a', name: 'cozinha' },
}

/** What each level of a repair opens, first to last. */
const REPAIR_OPENS: Readonly<Record<RepairId, readonly string[]>> = {
  [REPAIR_ID.casinha]: ['O cachorro de guarda já chegou na fazenda.'],
  [REPAIR_ID.ponte]: ['O Rio da estrada está aberto pra você pescar.'],
  [REPAIR_ID.monjolo]: ['Já dá pra fazer fubá com o seu milho.'],
  [REPAIR_ID.forno]: ['Já dá pra assar broa e doce de abóbora.'],
  [REPAIR_ID.estufa]: ESTUFA_SIDES.map((side, i) =>
    i === 0 ? `São ${side * side} canteiros protegidos do frio e do calor.` : `Agora são ${side * side} canteiros.`,
  ),
  // Its workshop comes later (`REPAIRS_SOON`): nobody can order it yet.
  [REPAIR_ID.engenho]: ['Vem ver como ficou.'],
  [REPAIR_ID.viveiro]: ['Já dá pra fazer muda com as suas frutas.'],
  [REPAIR_ID.bica]: [
    'Toda manhã ela rega 2 fileiras da horta.',
    'Agora ela rega 4 fileiras da horta.',
    'Agora ela rega a horta toda.',
  ],
  [REPAIR_ID.estacao]: [
    'Agora você vê a chance de chuva.',
    'Agora você vê quanto choveu.',
    'Agora você vê em quanto tempo o solo sem plantio seca.',
  ],
  [REPAIR_ID.casa]: ['O fogão a lenha já pode acender.'],
}

function newsOf(what: BuildWhat): WorkNews {
  if (typeof what === 'string') return BUILD_NEWS[what]
  const { repair, level, garden } = what
  const { o, name } = REPAIR_NAMES[repair]
  return {
    o,
    name: garden === 'second' ? `${name} da segunda horta` : name,
    opens: REPAIR_OPENS[repair][level - 1]!,
    change: level === 1 ? undefined : repair === REPAIR_ID.estufa ? 'cresceu' : 'melhorou',
  }
}

/** "às 15:50", "amanhã às 9:20", "em 2 dias, às 9:20". */
function readyAtWords(now: EpochMs, readyAt: EpochMs): string {
  const { days, hour, minute } = readyWhen(now, readyAt)
  const at = `às ${hour}:${String(minute).padStart(2, '0')}`
  return days === 0 ? at : days === 1 ? `amanhã ${at}` : `em ${days} dias, ${at}`
}

/** A friend just helped (Lucas 2026-12-27); null when the job is done in a moment: that news thanks them too. */
export function buildHelpWords(job: Build, now: EpochMs): PushWords | null {
  const names = job.helperNames ?? []
  if (names.length === 0 || isWorkAlmostDone(job, now)) return null
  const { o, name } = newsOf(job.what)
  return {
    title: `${helperList(names)} ${names.length === 1 ? 'deu' : 'deram'} uma mãozinha!`,
    body: `A obra d${o} ${name} adiantou e fica pronta ${readyAtWords(now, job.readyAt)}.`,
    icon: BUILDER_ICON,
  }
}

/** Tio Cedinho finished a job (Lucas 2026-12-27): what it opens, and who helped. */
export function buildReadyWords({ what, helperNames: names = [] }: Build): PushWords {
  const { o, name, opens, change } = newsOf(what)
  const thanks = names.length === 0 ? '' : ` ${helperList(names)} ${names.length === 1 ? 'ajudou' : 'ajudaram'}!`
  return {
    title: `${o.toUpperCase()} ${name} ${change ?? `ficou pront${o}`}!`,
    body: opens + thanks,
    icon: BUILDER_ICON,
  }
}
