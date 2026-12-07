import { isStarterLook, rollBiome, validateCharacterName, validateFarmName, type CharacterLook } from '@ff2/shared'
import { DEV_PLAYER_NAME, LOCAL_ACCOUNT_STORAGE_KEY, LOCAL_PLAYER_NAME } from '../constants/account'
import { AccountError, type AccountGateway, type FarmSummary, type PlayerProfile, type Session } from './AccountGateway'

interface LocalData {
  session: Session | null
  profile: PlayerProfile
}

/** Where the local gateway keeps its data: localStorage in the browser, a map in tests. */
export interface KeyValueStore {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

const LOCAL_USER_ID = 'local'
const emptyData = (): LocalData => ({ session: null, profile: { character: null, characterName: null, farm: null } })

/**
 * The offline backend (M1-M2): one player per browser, kept in localStorage. It follows the server's rules (same
 * checks from @ff2/shared, same refusals) so the screens behave the same when the http gateway replaces it.
 */
export class LocalAccountGateway implements AccountGateway {
  constructor(
    private readonly store: KeyValueStore,
    private readonly random: () => number = Math.random,
  ) {}

  async getSession(): Promise<Session | null> {
    return this.read().session
  }

  async signInWithGoogle(): Promise<Session> {
    return this.signIn(LOCAL_PLAYER_NAME)
  }

  async signInDev(): Promise<Session> {
    return this.signIn(DEV_PLAYER_NAME)
  }

  async signOut(): Promise<void> {
    const data = this.read()
    this.write({ ...data, session: null })
  }

  async getProfile(): Promise<PlayerProfile> {
    return this.signedIn().profile
  }

  /** One player per browser, so the name is never taken here; the server checks that. */
  async saveCharacter(rawName: string, look: CharacterLook): Promise<void> {
    const data = this.signedIn()
    const check = validateCharacterName(rawName)
    if (!check.ok) throw new AccountError('nome-invalido', { problem: check.problem })
    if (!isStarterLook(look)) throw new AccountError('personagem-invalido')
    this.write({ ...data, profile: { ...data.profile, character: look, characterName: check.name } })
  }

  async createFarm(rawName: string): Promise<FarmSummary> {
    const data = this.signedIn()
    if (!data.profile.character) throw new AccountError('sem-personagem')
    if (data.profile.farm) throw new AccountError('fazenda-existe')
    const check = validateFarmName(rawName)
    if (!check.ok) throw new AccountError('nome-invalido', { problem: check.problem })
    const farm: FarmSummary = { name: check.name, biome: rollBiome(this.random()) }
    this.write({ ...data, profile: { ...data.profile, farm } })
    return farm
  }

  private signIn(name: string): Session {
    const session: Session = { userId: LOCAL_USER_ID, name }
    this.write({ ...this.read(), session })
    return session
  }

  private signedIn(): LocalData {
    const data = this.read()
    if (!data.session) throw new AccountError('nao-autenticado')
    return data
  }

  private read(): LocalData {
    const raw = this.store.getItem(LOCAL_ACCOUNT_STORAGE_KEY)
    if (!raw) return emptyData()
    try {
      return { ...emptyData(), ...(JSON.parse(raw) as Partial<LocalData>) }
    } catch {
      return emptyData()
    }
  }

  private write(data: LocalData): void {
    this.store.setItem(LOCAL_ACCOUNT_STORAGE_KEY, JSON.stringify(data))
  }
}
