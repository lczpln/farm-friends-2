import { defineConfig } from 'drizzle-kit'

/** `pnpm --filter @ff2/server db:generate` writes a new SQL migration into drizzle/ after a schema change. */
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema/index.ts',
  out: './drizzle',
})
