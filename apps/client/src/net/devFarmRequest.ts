import type { JoinFarmRequest } from '@ff2/shared'
import { DEV_LOGIN_ENABLED } from '../constants/account'
import { DEBUG_QUERY_FLAG } from '../constants/debug'
import {
<<<<<<< HEAD
  DEV_LEVEL_PARAM,
  DEV_REIS_PARAM,
  DEV_TIERS_PARAM,
=======
  DEV_LETTER_PARAM,
  DEV_LEVEL_PARAM,
  DEV_REIS_PARAM,
>>>>>>> origin/main
  DEV_START_PARAM,
  DEV_TOUR_PARAM,
  VISIT_PARAM,
} from '../constants/net'

/**
 * What a dev-login build asks of the farm seat from the page's query: `?visitar=<farm name>` visits a farm,
 * `?inicio=<u>,<v>` starts the owner on that ground point (tiles) so a scripted check skips the walk there,
<<<<<<< HEAD
 * `?nivel=<n>` and `?reis=<n>` start the owner at that Nível and with that purse (Lucas, 2026-12-15),
 * `?ferramentas=enxada:1,regador:3` gives the hoe and the can those tiers (#401), and `?debug`
=======
 * `?nivel=<n>` and `?reis=<n>` start the owner at that Nível and with that purse (Lucas, 2026-12-15), `?carta=<unlock>`
 * has a letter about it waiting in the mailbox (#289), and `?debug`
>>>>>>> origin/main
 * starts past Tio Cedinho's tour unless `?tour` asks for it (#137): scripted checks skip it as they skip the entry.
 * Other builds always ask for their own farm, from where the farmer was.
 */
export function devFarmRequest(search: string): JoinFarmRequest {
  if (!DEV_LOGIN_ENABLED) return {}
  const query = new URLSearchParams(search)
  const visit = query.get(VISIT_PARAM)
  if (visit) return { visit }
  const request: JoinFarmRequest = {}
  const [x, y] = (query.get(DEV_START_PARAM) ?? '').split(',').map(Number)
  if (Number.isFinite(x) && Number.isFinite(y)) request.startAt = { x: x!, y: y! }
  const level = numberParam(query, DEV_LEVEL_PARAM)
  const reis = numberParam(query, DEV_REIS_PARAM)
<<<<<<< HEAD
  const tiers = tiersParam(query.get(DEV_TIERS_PARAM))
  if (level !== undefined || reis !== undefined || tiers) request.startAs = { level, reis, ...(tiers && { tiers }) }
=======
  const letter = query.get(DEV_LETTER_PARAM) ?? undefined
  if (level !== undefined || reis !== undefined || letter !== undefined) request.startAs = { level, reis, letter }
>>>>>>> origin/main
  if (query.has(DEBUG_QUERY_FLAG) && !query.has(DEV_TOUR_PARAM)) request.skipTour = true
  return request
}

function numberParam(query: URLSearchParams, name: string): number | undefined {
  const raw = query.get(name)
  if (raw === null || raw === '') return undefined
  const value = Number(raw)
  return Number.isFinite(value) ? value : undefined
}

/** `enxada:1,regador:3` as tool tiers (the server checks the tools and tiers). */
function tiersParam(raw: string | null): Record<string, number> | undefined {
  if (!raw) return undefined
  return Object.fromEntries(
    raw.split(',').map((pair) => {
      const [tool, tier] = pair.split(':')
      return [tool ?? '', Number(tier)]
    }),
  )
}
