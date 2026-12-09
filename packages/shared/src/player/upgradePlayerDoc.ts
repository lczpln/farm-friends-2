import { createDocUpgrader, type DocMigration } from '../docs/upgradeDoc'
import { PLAYER_DOC_VERSION, type PlayerDoc } from './PlayerDoc'

/**
 * One step per old version: PLAYER_DOC_MIGRATIONS[n] turns a version-n doc into version n + 1.
 * To change the doc: bump PLAYER_DOC_VERSION, add the step here, add a case to upgradePlayerDoc.test.ts.
 * Never edit a step that has shipped; stored docs depend on it.
 */
export const PLAYER_DOC_MIGRATIONS: Readonly<Record<number, DocMigration>> = {
  /** 1 -> 2: fishing (no line in the water, empty album). */
  1: (doc) => ({ ...doc, fishing: { cast: null, album: {} } }),
}

/** Reads a stored player doc of any known version as the current PlayerDoc. */
export const upgradePlayerDoc = createDocUpgrader<PlayerDoc>({
  kind: 'player doc',
  currentVersion: PLAYER_DOC_VERSION,
  migrations: PLAYER_DOC_MIGRATIONS,
})
