import { describe, expect, it } from 'vitest'
import { placeOver, placeOverOrBeside, tagBoxAt, type TagBox, type TagRoom } from './tagPlace'

/** A friend's gate on a 360x640 screen with the farmer before it, as measured in the game (screen px). */
const FARMER: TagBox = { left: 164, right: 196, top: 270, bottom: 320 }
const STALL: TagBox = { left: 67, right: 173, top: 180, bottom: 294 }
const NEXT_STALL: TagBox = { left: 259, right: 365, top: 276, bottom: 390 }
const RETURN_ROOM = 6
const EXTENT = { left: 110, right: 62, up: 84 }

const roomAt = (cameraDown = 0, extra: readonly TagBox[] = []): TagRoom => ({
  rest: { x: 249, y: 275 - cameraDown },
  extent: EXTENT,
  minX: 118,
  maxX: 290,
  highest: 174,
  placed: [FARMER, STALL, NEXT_STALL, ...extra].map((box) => ({
    ...box,
    top: box.top - cameraDown,
    bottom: box.bottom - cameraDown,
  })),
  gap: 6,
  tolerance: 1,
})

describe("the nearest gate's plaque", () => {
  it('stands over the stall while there is room under the HUD', () => {
    expect(placeOverOrBeside(roomAt(), false, RETURN_ROOM)).toEqual({ x: 249, y: 174, aside: false })
  })

  it('goes beside the stall instead of under the HUD, with its gate still under it', () => {
    // A camera resting a hair lower was enough to hide the plaque of the gate one stands at.
    for (const cameraDown of [0.001, 1, 50]) {
      const room = roomAt(cameraDown)
      expect(placeOver(room).y).toBeLessThan(room.highest)
      const spot = placeOverOrBeside(room, false, RETURN_ROOM)
      expect(spot).toMatchObject({ x: STALL.right + room.gap + EXTENT.left, aside: true })
      expect(spot.y).toBeGreaterThanOrEqual(room.highest)
      const box = tagBoxAt(spot.x, spot.y, EXTENT)
      for (const other of room.placed) {
        const isClear = box.left >= other.right || box.right <= other.left || box.bottom <= other.top
        expect(isClear).toBe(true)
      }
    }
  })

  it('stays aside until there is room to spare over the stall', () => {
    expect(placeOverOrBeside(roomAt(), true, RETURN_ROOM).aside).toBe(true)
    expect(placeOverOrBeside(roomAt(-RETURN_ROOM), true, RETURN_ROOM).aside).toBe(false)
  })

  it('has no place where both sides are taken, and folds as before', () => {
    const wall: TagBox = { left: 0, right: 360, top: 100, bottom: 290 }
    const room = roomAt(1, [wall])
    expect(placeOverOrBeside(room, false, RETURN_ROOM)).toEqual(placeOver(room))
  })
})
