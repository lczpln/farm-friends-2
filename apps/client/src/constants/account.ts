/** Accounts: who is playing and where their profile lives. */

/** `local` keeps the profile in this browser (offline, M1-M2); `http` talks to the game server (M3). */
export const ACCOUNT_BACKEND: 'local' | 'http' = import.meta.env.VITE_ACCOUNT_BACKEND === 'http' ? 'http' : 'local'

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

/** Where the local backend keeps its data (localStorage). */
export const LOCAL_ACCOUNT_STORAGE_KEY = 'ff2.conta'
export const LOCAL_PLAYER_NAME = 'Jogador'
export const DEV_PLAYER_NAME = 'Dev'
