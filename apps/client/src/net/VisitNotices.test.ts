import { VISITOR_EVENT } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { SOUND } from '../constants/audio'
import { visitShown } from './VisitNotices'

describe('visit notices', () => {
  it('rings for an arrival only, and ignores a message it cannot read', () => {
    expect(visitShown({ event: VISITOR_EVENT.arrived, name: 'Rosa' })).toMatchObject({
      text: 'Rosa está na sua fazenda',
      soundId: SOUND.visitArrives,
    })
    expect(visitShown({ event: VISITOR_EVENT.waiting, name: 'Bia' })).toMatchObject({
      text: 'Bia chegou na porteira',
      soundId: SOUND.visitArrives,
    })
    const left = visitShown({ event: VISITOR_EVENT.left, name: 'Rosa' })
    expect(left?.text).toBe('Rosa foi embora')
    expect(left?.soundId).toBeUndefined()
    expect(visitShown({ event: 'danced', name: 'Rosa' })).toBeUndefined()
    expect(visitShown({ event: VISITOR_EVENT.arrived })).toBeUndefined()
    expect(visitShown(null)).toBeUndefined()
  })
})
