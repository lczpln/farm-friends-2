import { expect, it } from 'vitest'
import { FIRST_GRAPHICS_LEVEL } from '../constants/graphics'
import { readGraphicsRecord } from './graphicsRecord'

it('reads back what the device kept, and starts anew from anything missing or broken', () => {
  const kept = { level: 'medium', next: 'high', failed: { high: { times: 2, until: 5 } } } as const
  expect(readGraphicsRecord(JSON.stringify(kept))).toEqual(kept)
  const anew = { level: FIRST_GRAPHICS_LEVEL, failed: {} }
  for (const text of [null, 'null', '{"lev', '{"level":"mega","failed":{"high":{"times":"many"},"mega":1}}'])
    expect(readGraphicsRecord(text)).toEqual(anew)
})
