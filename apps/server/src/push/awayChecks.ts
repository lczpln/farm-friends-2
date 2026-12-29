import { MINUTE_MS } from '@ff2/shared'

const CHECK_EVERY_MS = MINUTE_MS

/** What comes with the clock, also on a farm with nobody on it (a farm's own tick only runs while somebody is). */
export interface AwayCheck {
  /** Looks for what came since the last look, and tells it or settles it. */
  check(): Promise<void>
}

/** Looks every minute; one check that fails stops no other. */
export function startAwayChecks(checks: readonly AwayCheck[], onError: (error: unknown) => void): NodeJS.Timeout {
  return setInterval(() => {
    for (const each of checks) each.check().catch(onError)
  }, CHECK_EVERY_MS).unref()
}
