import type {
  Biome,
  CharacterLook,
  FriendEntry,
  FriendList,
  FriendRefusal,
  FriendRequestReply,
  GiftRefusal,
  GiftReply,
  GiftRequest,
} from '@ff2/shared'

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
  | FriendRefusal
  | GiftRefusal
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
 * Accounts and the player's profile, as the entry screens use them, on the game server (Better Auth with Google,
 * apps/server).
 */
export interface AccountGateway {
  getSession(): Promise<Session | null>
  /** Leaves the page for Google's sign-in. */
  signInWithGoogle(): Promise<Session | null>
  /** The development bypass, as the dev player of that name (made on first use). Only when DEV_LOGIN_ENABLED. */
  signInDev(name?: string): Promise<Session>
  signOut(): Promise<void>
  getProfile(): Promise<PlayerProfile>
  /** Saves the name and look; refused with `nome-em-uso` when another player has the name. */
  saveCharacter(name: string, look: CharacterLook): Promise<void>
  /** Names the farm; the biome is drawn by the backend, never by the client. Once per player. */
  createFarm(name: string): Promise<FarmSummary>
  /** The player's friends, the requests waiting for their answer and the ones they sent (#165). */
  getFriends(): Promise<FriendList>
  /** Asks the player with that character name to be friends (the server finds them; case and accents do not count). */
  requestFriend(name: string): Promise<FriendRequestReply>
  acceptFriend(name: string): Promise<FriendEntry>
  refuseFriend(name: string): Promise<FriendEntry>
  unfriend(name: string): Promise<FriendEntry>
  /** Sends a friend units of one Bolsa stack (#195); the server moves them and both rooms send the docs again. */
  giftFriend(request: GiftRequest): Promise<GiftReply>
}
