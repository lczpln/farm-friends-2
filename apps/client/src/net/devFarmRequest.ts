import { HORSES, type JoinFarmRequest, type JoinMineRequest } from '@ff2/shared'
import { DEV_LOGIN_ENABLED } from '../constants/account'
import { DEBUG_QUERY_FLAG, PERF_QUERY_FLAG } from '../constants/debug'
import {
  DEV_LETTER_PARAM,
  DEV_MINE_PARAM,
  DEV_LEVEL_PARAM,
  DEV_REIS_PARAM,
  DEV_TIERS_PARAM,
  DEV_ITEMS_PARAM,
  DEV_REPAIRS_PARAM,
  DEV_HORSE_PARAM,
  DEV_JAR_PARAM,
  DEV_START_PARAM,
  DEV_TOUR_PARAM,
  VISIT_PARAM,
} from '../constants/net'

/**
 * What a dev-login build asks of the farm seat from the page's query: `?visitar=<farm name>` visits a farm,
 * `?inicio=<u>,<v>` starts the owner on that ground point (tiles) so a scripted check skips the walk there,
 * `?nivel=<n>` and `?reis=<n>` start the owner at that Nível and with that purse (Lucas, 2026-12-15), `?carta=<unlock>`
 * has a letter about it waiting in the mailbox (#289), `?ferramentas=enxada:1,regador:3` gives the hoe and the can
 * those tiers (#401), `?bolsa=lenha:30` puts those in the Bolsa (#273), `?consertos=ponte:1` has those repairs done (#275),
 * `?cavalo=ponei` starts the owner riding that horse (#888), `?pote=25` has so many hours away waiting in the porch jar (#206), `?mina=<floor>` puts the player in the mine (#180), and `?debug`
 * with `?decoracoes=rede,mirante` places the listed pieces on a fresh farm (`30` loads thirty moving pieces). Debug
 * starts past Tio Cedinho's tour unless `?tour` asks for it (#137): scripted checks skip it as they skip the entry.
 * Other builds always ask for their own farm, from where the farmer was.
 */
export function devFarmRequest(search: string): JoinFarmRequest {
  if (!DEV_LOGIN_ENABLED) return {}
  const query = new URLSearchParams(search)
  const visit = query.get(VISIT_PARAM)
  if (visit) return { visit }
  const request: JoinFarmRequest = {}
  const decorations = query.get('decoracoes')
  if (decorations && (query.has(DEBUG_QUERY_FLAG) || query.has(PERF_QUERY_FLAG))) request.decorations = decorations
  const [x, y] = (query.get(DEV_START_PARAM) ?? '').split(',').map(Number)
  if (Number.isFinite(x) && Number.isFinite(y)) request.startAt = { x: x!, y: y! }
  const level = numberParam(query, DEV_LEVEL_PARAM)
  const reis = numberParam(query, DEV_REIS_PARAM)
  const letter = query.get(DEV_LETTER_PARAM) ?? undefined
  const tiers = countsParam(query.get(DEV_TIERS_PARAM))
  const items = countsParam(query.get(DEV_ITEMS_PARAM))
  const repairs = countsParam(query.get(DEV_REPAIRS_PARAM))
  const jarHours = numberParam(query, DEV_JAR_PARAM)
  const horse = HORSES.find(({ id }) => id === query.get(DEV_HORSE_PARAM))?.id
  const asked = [level, reis, jarHours, letter, horse, tiers, items, repairs]
  if (asked.some((start) => start !== undefined)) {
    request.startAs = {
      level,
      reis,
      letter,
      jarHours,
      horse,
      ...(tiers && { tiers }),
      ...(items && { items }),
      ...(repairs && { repairs }),
    }
  }
  if (query.has(DEBUG_QUERY_FLAG) && !query.has(DEV_TOUR_PARAM)) request.skipTour = true
  if (query.has(DEV_MINE_PARAM)) request.startInMine = true
  return request
}

/** The mine floor a dev-login build asks for with `?mina=<floor>` (#180); other builds start on the first. */
export function devMineRequest(search: string): JoinMineRequest {
  if (!DEV_LOGIN_ENABLED) return {}
  const floor = numberParam(new URLSearchParams(search), DEV_MINE_PARAM)
  return floor === undefined ? {} : { floor }
}

function numberParam(query: URLSearchParams, name: string): number | undefined {
  const raw = query.get(name)
  if (raw === null || raw === '') return undefined
  const value = Number(raw)
  return Number.isFinite(value) ? value : undefined
}

/** `enxada:1,regador:3` as tool tiers, `lenha:30` as Bolsa counts (the server checks the ids and numbers). */
function countsParam(raw: string | null): Record<string, number> | undefined {
  if (!raw) return undefined
  return Object.fromEntries(
    raw.split(',').map((pair) => {
      const [id, count] = pair.split(':')
      return [id ?? '', Number(count)]
    }),
  )
}
