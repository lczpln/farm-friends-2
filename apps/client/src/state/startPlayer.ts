import { addItem, createPlayerDoc, STARTER_SEEDS, type Biome, type CharacterLook, type PlayerDoc } from '@ff2/shared'
import { LOCAL_PLAYER_ID } from '../constants/save'
import { DEFAULT_FARM } from '../constants/farm'

export interface StartPlayerOptions {
  look: CharacterLook
  farm?: { name: string; biome: Biome }
  spawn: { x: number; y: number }
  now: number
}

/** A new offline player: the shared new-player doc, plus the uncle's bag of starter seeds. */
export function startPlayer({ look, farm, spawn, now }: StartPlayerOptions): PlayerDoc {
  const doc = createPlayerDoc({
    id: LOCAL_PLAYER_ID,
    look,
    farm: { ...(farm ?? DEFAULT_FARM), world: { x: 0, y: 0 } },
    spawn: { mapId: '', x: spawn.x, y: spawn.y },
    now,
  })
  for (const [seedId, qty] of Object.entries(STARTER_SEEDS)) addItem(doc.inventory, seedId, qty)
  return doc
}
