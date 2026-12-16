import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { MIGRATIONS_FOLDER, type Database } from '../db/database'
import * as schema from '../db/schema'

/** An in-memory Postgres (PGlite) with every migration applied: real SQL, no Docker. */
export async function createTestDatabase(): Promise<{
  db: Database
  reset: () => Promise<void>
  close: () => Promise<void>
}> {
  const client = new PGlite()
  const db = drizzle(client, { schema })
  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER })
  const reset = async () => {
    const { rows } = await client.query<{ tablename: string }>(
      `SELECT tablename FROM pg_tables WHERE schemaname = 'public'`,
    )
    if (rows.length > 0) {
      const names = rows.map((row) => `"${row.tablename}"`).join(', ')
      await client.exec(`TRUNCATE TABLE ${names} RESTART IDENTITY CASCADE`)
    }
  }
  return { db: db as unknown as Database, reset, close: () => client.close() }
}
