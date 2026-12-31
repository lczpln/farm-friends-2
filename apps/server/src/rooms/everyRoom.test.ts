import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'

const ROOMS = fileURLToPath(new URL('.', import.meta.url))
const rooms = readdirSync(ROOMS).filter((name) => /Room\.ts$/.test(name))
const roomsWith = (pattern: RegExp) => rooms.filter((name) => pattern.test(readFileSync(ROOMS + name, 'utf8')))

/** `MapRoom.onCreate` opens the voices, the horses and the sky; a room with its own would come without them. */
it('every room opens in MapRoom and only prepares what is its own', () => {
  expect(roomsWith(/\bextends Room\b/)).toEqual(['MapRoom.ts'])
  expect(roomsWith(/\bonCreate\(/)).toEqual(['MapRoom.ts'])
})
