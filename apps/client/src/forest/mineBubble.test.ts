import { createPlayerDoc, defaultStarterLook, MINE_OPEN_LEVEL } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { MINE_PIN, MINE_TEXT } from '../constants/mine'
import { boardedText, mineBubble } from './mineBubble'

function docAt(level: number) {
  const doc = createPlayerDoc({
    id: 'owner',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: Date.UTC(2026, 3, 20),
  })
  doc.progress.level = level
  return doc
}

describe('the bubble that goes into the mine', () => {
  it('waits greyed for its Nível, with the Nível under it and in the toast', () => {
    const doc = docAt(MINE_OPEN_LEVEL - 1)
    expect(mineBubble(doc)).toMatchObject({ empty: true, caption: { lock: true, text: `Nível ${MINE_OPEN_LEVEL}` } })
    expect(boardedText(doc)).toBe(MINE_TEXT.locked(MINE_OPEN_LEVEL))
  })

  it('stays locked at that Nível without asking for it again, until the letter is read', () => {
    const doc = docAt(MINE_OPEN_LEVEL)
    expect(mineBubble(doc)).toEqual({ iconId: MINE_PIN.icon, locked: true })
    expect(boardedText(doc)).toBe(MINE_TEXT.boarded)
    doc.mineOpenedAt = 1
    expect(mineBubble(doc)).toEqual({ iconId: MINE_PIN.icon })
  })
})
