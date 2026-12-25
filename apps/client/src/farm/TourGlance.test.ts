import { beforeEach, describe, expect, it, vi } from 'vitest'
import { TOUR_GLANCE } from '../constants/tour'
import { TourGlance } from './TourGlance'

const BOX = { x: 300, y: 900 }
const WHOLE_TRIP_MS = TOUR_GLANCE.goMs + TOUR_GLANCE.stayMs

describe("the tour's glance at the shipping box", () => {
  let follows: boolean
  let busy: boolean
  const lookAt = vi.fn()
  const recentre = vi.fn()
  let glance: TourGlance

  beforeEach(() => {
    follows = true
    busy = false
    lookAt.mockClear()
    recentre.mockClear()
    glance = new TourGlance({ lookAt, recentre, viewFollows: () => follows, farmerBusy: () => busy })
    glance.start(BOX)
  })

  const goAway = () => glance.update(TOUR_GLANCE.calmMs, false)

  it('goes to the box, stays, comes back to the farmer, once', () => {
    goAway()
    expect(lookAt).toHaveBeenCalledExactlyOnceWith(BOX.x, BOX.y, TOUR_GLANCE.goMs)
    glance.update(WHOLE_TRIP_MS - 1, false)
    expect(recentre).not.toHaveBeenCalled()
    expect(glance.guidesView).toBe(true)
    glance.update(1, false)
    expect(glance.guidesView).toBe(false)
    glance.update(WHOLE_TRIP_MS, false)
    expect(recentre).toHaveBeenCalledOnce()
    expect(lookAt).toHaveBeenCalledOnce()
  })

  it('waits while the farmer works or something holds the screen, for a whole calm moment', () => {
    busy = true
    goAway()
    busy = false
    glance.update(TOUR_GLANCE.calmMs, true)
    glance.update(TOUR_GLANCE.calmMs - 1, false)
    expect(lookAt).not.toHaveBeenCalled()
    glance.update(1, false)
    expect(lookAt).toHaveBeenCalledOnce()
  })

  it('leaves the view where the player drags it', () => {
    goAway()
    follows = false
    glance.update(WHOLE_TRIP_MS, false)
    follows = true
    glance.update(WHOLE_TRIP_MS, false)
    expect(recentre).not.toHaveBeenCalled()
  })

  it('stays while bubbles are open on the box and comes back as soon as the farmer walks', () => {
    goAway()
    glance.update(WHOLE_TRIP_MS * 2, true)
    expect(recentre).not.toHaveBeenCalled()
    busy = true
    glance.update(1, true)
    expect(recentre).toHaveBeenCalledOnce()
  })

  it('comes back when the step ends meanwhile, and never leaves if it ended before', () => {
    glance.stop()
    goAway()
    expect(lookAt).not.toHaveBeenCalled()
    glance.start(BOX)
    goAway()
    glance.stop()
    expect(recentre).toHaveBeenCalledOnce()
  })
})
