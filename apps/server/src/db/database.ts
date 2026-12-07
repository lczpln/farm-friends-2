import { SERVER_PATHS } from '../paths'
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core'
import type * as schema from './schema'

/** Any Drizzle Postgres database with our schema: node-postgres in the server, PGlite in tests. */
export type Database = PgDatabase<PgQueryResultHKT, typeof schema>

/** Folder of the SQL migrations written by drizzle-kit. */
export const MIGRATIONS_FOLDER = SERVER_PATHS.migrations
