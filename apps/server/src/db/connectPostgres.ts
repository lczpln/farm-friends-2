import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import pg from 'pg'
import { MIGRATIONS_FOLDER, type Database } from './database'
import * as schema from './schema'

/** Connections in the pool: the flush and auth requests must not wait on each other. */
const POOL_SIZE = 5

export interface PostgresConnection {
  db: Database
  close: () => Promise<void>
}

export function connectPostgres(databaseUrl: string): PostgresConnection {
  const pool = new pg.Pool({ connectionString: databaseUrl, max: POOL_SIZE })
  return { db: drizzle(pool, { schema }), close: () => pool.end() }
}

/** Applies pending SQL migrations (drizzle/), at boot before the store loads. */
export async function migratePostgres(db: Database): Promise<void> {
  await migrate(db as Parameters<typeof migrate>[0], { migrationsFolder: MIGRATIONS_FOLDER })
}
