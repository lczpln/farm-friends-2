import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core'
import type * as schema from './schema'

/** Any Drizzle Postgres database with our schema: node-postgres in the server, PGlite in tests. */
export type Database = PgDatabase<PgQueryResultHKT, typeof schema>

/** Folder of the SQL migrations written by drizzle-kit, relative to this app's root. */
export const MIGRATIONS_FOLDER = new URL('../../drizzle', import.meta.url).pathname
