import type { JoinFarmRequest } from '@ff2/shared'
import { DEV_LOGIN_ENABLED } from '../constants/account'
import { DEV_START_PARAM, VISIT_PARAM } from '../constants/net'

/**
 * What a dev-login build asks of the farm seat from the page's query: `?visitar=<farm name>` visits a farm,
 * `?inicio=<u>,<v>` starts the owner on that ground point (tiles) so a scripted check skips the walk there.
 * Other builds always ask for their own farm, from where the farmer was.
 */
export function devFarmRequest(search: string): JoinFarmRequest {
  if (!DEV_LOGIN_ENABLED) return {}
  const query = new URLSearchParams(search)
  const visit = query.get(VISIT_PARAM)
  if (visit) return { visit }
  const [x, y] = (query.get(DEV_START_PARAM) ?? '').split(',').map(Number)
  return Number.isFinite(x) && Number.isFinite(y) ? { startAt: { x: x!, y: y! } } : {}
}
