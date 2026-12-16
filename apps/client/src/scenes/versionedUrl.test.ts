import { describe, expect, it } from 'vitest'
import { versionedUrl } from './versionedUrl'

const VERSIONS = { 'assets/atelier/phaser/pecas.png': 'aaa111', 'maps/farm.tmj': 'bbb222' }

describe('versionedUrl', () => {
  it('puts the file content version in the url', () => {
    expect(versionedUrl('assets/atelier/phaser/pecas.png', VERSIONS)).toBe('assets/atelier/phaser/pecas.png?v=aaa111')
  })

  it('finds a file asked for from the current folder', () => {
    expect(versionedUrl('./maps/farm.tmj', VERSIONS)).toBe('./maps/farm.tmj?v=bbb222')
  })

  it('leaves urls the build does not know alone', () => {
    expect(versionedUrl('assets/novo.png', VERSIONS)).toBe('assets/novo.png')
    expect(versionedUrl('data:image/png;base64,AAAA', VERSIONS)).toBe('data:image/png;base64,AAAA')
  })
})
