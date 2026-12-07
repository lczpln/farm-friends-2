import type { BetterAuthPlugin } from 'better-auth'
import type { ServerConfig } from '../config/env'

/**
 * Plugins the server runs with. `process.env.NODE_ENV` is replaced by "production" in production builds
 * (build.ts), which turns the dev branch into dead code and leaves the dev login module out of the bundle.
 */
export async function loadAuthPlugins(config: ServerConfig): Promise<BetterAuthPlugin[]> {
  if (process.env.NODE_ENV !== 'production' && config.devLogin && !config.production) {
    const { devLoginPlugin } = await import('./devLogin/devLoginPlugin')
    return [devLoginPlugin()]
  }
  return []
}
