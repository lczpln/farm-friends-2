/** Accounts: who is playing and where their profile lives. */

/**
 * The login bypass for development: on in `vite dev`, or in a build made with VITE_DEV_LOGIN=1. A production build
 * leaves it false, so the bundler drops the dev button and its call.
 */
export const DEV_LOGIN_ENABLED: boolean = import.meta.env.DEV || import.meta.env.VITE_DEV_LOGIN === '1'

/** Server routes (apps/server, Better Auth under /api/auth). */
export const API = {
  googleSignIn: '/api/auth/sign-in/social',
  session: '/api/auth/get-session',
  signOut: '/api/auth/sign-out',
  devSignIn: '/api/auth/dev/sign-in',
  profile: '/api/profile',
  character: '/api/profile/character',
  farm: '/api/farm',
} as const
export const GOOGLE_PROVIDER = 'google'

export const DEV_PLAYER_NAME = 'Dev'
