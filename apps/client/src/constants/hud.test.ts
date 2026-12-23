import { describe, expect, it } from 'vitest'
import { MENU_TEXT } from './hud'

describe('MENU_TEXT.xp', () => {
  it('shows whole XP even when side work left a fraction', () => {
    expect(MENU_TEXT.xp(121.20000000000002, 128)).toBe('121/128')
    expect(MENU_TEXT.xp(1200, 13000)).toBe('1.200/13.000')
  })
})
