import type { Biome, CharacterLook } from '@ff2/shared'

export interface Session {
  userId: string
  name: string
}

export interface FarmSummary {
  name: string
  biome: Biome
}

/** What the entry screens need to know to send the player on: a character and a farm, each made once. */
export interface PlayerProfile {
  character: CharacterLook | null
  /** The character's name, unique among players (case and accents do not count). */
  characterName: string | null
  farm: FarmSummary | null
}

/** Why a call failed, as the server says it (error codes of apps/server), or `rede` when it could not be reached. */
export type AccountErrorCode =
  | 'nao-autenticado'
  | 'nome-invalido'
  | 'nome-em-uso'
  | 'personagem-invalido'
  | 'sem-personagem'
  | 'fazenda-existe'
  | 'rede'

export class AccountError extends Error {
  constructor(
    readonly code: AccountErrorCode,
    readonly details: Record<string, unknown> = {},
  ) {
    super(`account: ${code}`)
  }
}

/**
 * Accounts and the player's profile, as the entry screens use them. The local gateway keeps everything in this
 * browser (offline, M1-M2); the http one talks to the game server (M3: Better Auth with Google, apps/server).
 */
export interface AccountGateway {
  getSession(): Promise<Session | null>
  /** Leaves the page for Google's sign-in when there is a server; the local gateway signs in at once. */
  signInWithGoogle(): Promise<Session | null>
  /** The development bypass. Only called when DEV_LOGIN_ENABLED. */
  signInDev(): Promise<Session>
  signOut(): Promise<void>
  getProfile(): Promise<PlayerProfile>
  /** Saves the name and look; refused with `nome-em-uso` when another player has the name. */
  saveCharacter(name: string, look: CharacterLook): Promise<void>
  /** Names the farm; the biome is drawn by the backend, never by the client. Once per player. */
  createFarm(name: string): Promise<FarmSummary>
}
