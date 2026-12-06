/**
 * Versioned JSON documents (the player doc, server-wide docs) are stored as JSONB and read back on boot.
 * Each format change bumps the version and adds one migration step from the previous version, so a document
 * written by any older server is upgraded in order when it loads. Steps are pure and never touch the database.
 */

/** Any stored document carries its format version in `v`. */
export interface VersionedDoc {
  v: number
}

/** Turns a document of version N into version N + 1. */
export type DocMigration = (doc: Record<string, unknown>) => Record<string, unknown>

export interface DocUpgraderOptions {
  /** Name used in error messages, e.g. "player doc". */
  kind: string
  /** The version this code reads and writes. */
  currentVersion: number
  /** migrations[n] upgrades version n to n + 1; one entry for every version from the first up to current - 1. */
  migrations: Readonly<Record<number, DocMigration>>
}

export class DocVersionError extends Error {
  override name = 'DocVersionError'
}

/** Builds the function that upgrades a stored document of any known version to the current one. */
export function createDocUpgrader<Doc extends VersionedDoc>(options: DocUpgraderOptions): (raw: unknown) => Doc {
  const { kind, currentVersion, migrations } = options

  return (raw) => {
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
      throw new DocVersionError(`${kind}: stored value is not an object`)
    }
    let doc = raw as Record<string, unknown>
    let version = doc.v
    if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
      throw new DocVersionError(`${kind}: missing or invalid version ${String(version)}`)
    }
    if (version > currentVersion) {
      // Written by a newer server: refuse rather than silently drop fields on the next save.
      throw new DocVersionError(`${kind}: version ${version} is newer than this server (${currentVersion})`)
    }
    while (version < currentVersion) {
      const migrate = migrations[version]
      if (!migrate) throw new DocVersionError(`${kind}: no migration from version ${version}`)
      doc = migrate(doc)
      version += 1
      doc.v = version
    }
    return doc as unknown as Doc
  }
}
