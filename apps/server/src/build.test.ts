import { describe, expect, it } from 'vitest'
import { buildServer } from '../build'
import { DEV_SIGN_IN_PATH } from './auth/devLogin/devLoginPlugin'

describe('production server build', () => {
  it('leaves the dev login and Playwright fixtures out of the bundle', async () => {
    const result = await buildServer({ write: false })
    const bundle = result.outputFiles?.map((file) => file.text).join('\n') ?? ''
    expect(bundle).toContain('better-auth')
    expect(bundle).not.toContain(DEV_SIGN_IN_PATH)
    expect(bundle).not.toContain('ff2-dev-login')
    expect(bundle).not.toContain('devLoginPlugin')
    expect(bundle).not.toContain('/api/e2e/village')
    expect(bundle).not.toContain('/api/e2e/farm')
    expect(bundle).not.toContain('FF2_PLAYWRIGHT')
  }, 30_000)
})
