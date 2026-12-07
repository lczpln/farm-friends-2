import { build, type BuildResult } from 'esbuild'

export const ENTRY = new URL('./src/main.ts', import.meta.url).pathname
export const OUT_FILE = new URL('./dist/main.mjs', import.meta.url).pathname

/**
 * Bundles the server for production. NODE_ENV is replaced by "production" at build time, so development-only
 * code (the dev login) becomes dead code and is left out of the bundle. npm packages stay external.
 */
export function buildServer(options: { write: boolean }): Promise<BuildResult<{ write: boolean }>> {
  return build({
    entryPoints: [ENTRY],
    outfile: OUT_FILE,
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node22',
    packages: 'external',
    // The workspace package is TypeScript source: bundle it instead of leaving it external.
    alias: { '@ff2/shared': new URL('../../packages/shared/src/index.ts', import.meta.url).pathname },
    define: { 'process.env.NODE_ENV': '"production"' },
    minifySyntax: true,
    write: options.write,
  })
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await buildServer({ write: true })
  console.info(`built ${OUT_FILE}`)
}
