import { describe, expect, it } from 'vitest'
import { ConfigError, ENV, loadServerConfig } from './env'

const PRODUCTION_ENV = {
  [ENV.nodeEnv]: 'production',
  [ENV.databaseUrl]: 'postgres://db/ff2',
  [ENV.authSecret]: 's'.repeat(40),
  [ENV.authUrl]: 'https://api.example.test',
  [ENV.clientOrigin]: 'https://example.test',
  [ENV.googleClientId]: 'id',
  [ENV.googleClientSecret]: 'secret',
}

describe('loadServerConfig', () => {
  it('reads a complete production setup with the bypass off', () => {
    const config = loadServerConfig(PRODUCTION_ENV)
    expect(config.production).toBe(true)
    expect(config.devLogin).toBe(false)
    expect(config.auth.google).toEqual({ clientId: 'id', clientSecret: 'secret' })
  })

  it('refuses to start production with the dev login enabled', () => {
    expect(() => loadServerConfig({ ...PRODUCTION_ENV, [ENV.devLogin]: '1' })).toThrow(ConfigError)
  })

  it('refuses production without Google or secrets', () => {
    expect(() => loadServerConfig({ ...PRODUCTION_ENV, [ENV.googleClientSecret]: undefined })).toThrow(ConfigError)
    expect(() => loadServerConfig({ ...PRODUCTION_ENV, [ENV.authSecret]: undefined })).toThrow(ConfigError)
  })

  it('turns the dev login on only with FF2_DEV_LOGIN=1', () => {
    const base = { [ENV.databaseUrl]: 'postgres://localhost/ff2' }
    expect(loadServerConfig(base).devLogin).toBe(false)
    expect(loadServerConfig({ ...base, [ENV.devLogin]: 'true' }).devLogin).toBe(false)
    expect(loadServerConfig({ ...base, [ENV.devLogin]: '1' }).devLogin).toBe(true)
  })

  it('sends notifications only with both VAPID keys and an address to answer to', () => {
    const keys = { [ENV.vapidPublicKey]: 'public', [ENV.vapidPrivateKey]: 'private' }
    expect(loadServerConfig(PRODUCTION_ENV).push).toBeNull()
    expect(loadServerConfig({ ...PRODUCTION_ENV, ...keys }).push).toEqual({
      publicKey: 'public',
      privateKey: 'private',
      subject: PRODUCTION_ENV[ENV.clientOrigin],
    })
    expect(() => loadServerConfig({ ...PRODUCTION_ENV, ...keys, [ENV.vapidPrivateKey]: '' })).toThrow(ConfigError)
    expect(() => loadServerConfig({ ...PRODUCTION_ENV, ...keys, [ENV.vapidSubject]: 'eu' })).toThrow(ConfigError)
  })

  it('runs development without Google credentials', () => {
    expect(loadServerConfig({ [ENV.databaseUrl]: 'postgres://localhost/ff2' }).auth.google).toBeNull()
  })
})
