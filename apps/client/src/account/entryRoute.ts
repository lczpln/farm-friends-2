import type { PlayerProfile, Session } from './AccountGateway'

/** The screen a player goes to after the title: what they still lack, in order. */
export type EntryStep = 'login' | 'character' | 'farm-creation' | 'farm'

export function nextEntryStep(session: Session | null, profile: PlayerProfile | null): EntryStep {
  if (!session || !profile) return 'login'
  if (!profile.character || !profile.characterName) return 'character'
  if (!profile.farm) return 'farm-creation'
  return 'farm'
}
