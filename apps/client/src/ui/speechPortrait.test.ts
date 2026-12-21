import { DANILO_LOOK, VILLAGE_NPCS } from '@ff2/shared'
import type Phaser from 'phaser'
import { it, expect, vi } from 'vitest'
import { LETTER_LOOK } from '../constants/mailbox'
import { headAboveFootOf } from '../constants/village'
import { npcHead, npcHeadKey } from './letter/npcHead'
import { speechHead } from './speechPortrait'
import { bakedHead } from './headPortrait'

vi.mock('./headPortrait', () => ({ bakedHead: vi.fn() }))

const scene = {} as Phaser.Scene

it('keeps the exact mailbox framing and cache key, separate from the larger dialogue crop', async () => {
  const { headRadius, headFocusBelowHead } = LETTER_LOOK
  const letter = npcHeadKey('cedinho', headRadius)
  vi.mocked(bakedHead).mockImplementation(async (_scene, _look, cut) => cut.key)
  expect(await npcHead(scene, 'cedinho', headRadius, headFocusBelowHead)).toBe(letter)
  expect(bakedHead).toHaveBeenLastCalledWith(scene, VILLAGE_NPCS.cedinho.look, {
    key: letter,
    radius: headRadius,
    focusBelowHead: headFocusBelowHead,
    headAboveFoot: headAboveFootOf('cedinho'),
  })
  expect(await speechHead(scene, 'cedinho')).not.toBe(letter)
  expect(await npcHead(scene, 'unknown', headRadius, headFocusBelowHead)).toBeUndefined()
})

it('uses the speaking character’s world outfit including Danilo’s cap and glasses', async () => {
  for (const id of ['cedinho', 'cida', 'ana', 'lurdinha', 'patricia', 'danilo'] as const) {
    await speechHead(scene, id)
    const look = id === 'danilo' ? DANILO_LOOK : VILLAGE_NPCS[id].look
    expect(bakedHead).toHaveBeenLastCalledWith(
      scene,
      look,
      expect.objectContaining({ key: expect.stringContaining(id) }),
    )
  }
})

it('leaves speech available if the renderer fails', async () => {
  vi.mocked(bakedHead).mockRejectedValueOnce(new Error('Missing sprite'))
  expect(await speechHead(scene, 'cida')).toBeUndefined()
})
