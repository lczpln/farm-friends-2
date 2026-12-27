import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { expectsShoal } from '../river/riverRoad'
import { nextAnaLine, pandoraReply, PANDORA, witnessedPandora } from './npcLines'

const bridge = { x: 2, y: 3 }
function angler() {
  return createPlayerDoc({
    id: 'fisher',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Ponte', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'rio-estrada', ...bridge },
    now: 0,
  })
}

describe('Pandora requires a landed pintado and an open bridge', () => {
  it('waits for the right line even with both requirements met', () => {
    const doc = angler()
    doc.repairs.ponte = 1
    doc.fishing.album.pintado = { caught: 1, bestCm: 110, bestQuality: 1 }
    for (let i = 0; i <= 7; i++) {
      const next = [...doc.story.seen]
      expect(nextAnaLine(next)).toBe(i)
      expect(pandoraReply(doc, next)).toBeUndefined()
      doc.story.seen = next
      expect(expectsShoal(doc, bridge)).toBe(i === 7)
    }
  })

  it.each(['missing', 'sighted', 'other fish', 'bridge broken'])(
    'does not use stale story flags to bypass %s',
    (reason) => {
      const doc = angler()
      if (reason !== 'bridge broken') doc.repairs.ponte = 1
      if (reason !== 'missing')
        doc.fishing.album[reason === 'other fish' ? 'pacu' : 'pintado'] = {
          caught: reason === 'sighted' ? 0 : 1,
          bestCm: 80,
          bestQuality: 1,
        }
      doc.story.seen = ['ana:pintado:pandora', PANDORA.clue]
      expect(expectsShoal(doc, bridge)).toBe(false)
      doc.story.seen.push(PANDORA.witnessed)
      expect(witnessedPandora(doc)).toBe(false)
      expect(pandoraReply(doc, [...doc.story.seen])).toBeUndefined()
      expect(doc.story.seen).not.toContain(PANDORA.told)
      doc.repairs.ponte = 1
      doc.fishing.album.pintado = { caught: 1, bestCm: 120, bestQuality: 2 }
      expect(witnessedPandora(doc)).toBe(true)
      expect(expectsShoal(doc, bridge)).toBe(false)
      expect(pandoraReply(doc, [...doc.story.seen])).toBe('ending')
      expect(pandoraReply(doc, [...doc.story.seen])).toBeUndefined()
    },
  )
})
