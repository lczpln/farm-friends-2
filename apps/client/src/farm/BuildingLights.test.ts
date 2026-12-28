import { BARN_FRAME, BUILD_ID, COOP_FRAME } from '@ff2/shared'
import type Phaser from 'phaser'
import { expect, it, vi } from 'vitest'
import { SCAFFOLD } from '../constants/carpentry'
import { PIECE_LIGHTS } from '../constants/lighting'
import { BuildingLights } from './BuildingLights'

const building = (name: string, frame = name) => ({ name, frame: { name: frame } }) as Phaser.GameObjects.Image

it('lights every size of coop and barn once finished, and puts out one that is gone or under work', () => {
  const putOut = vi.fn()
  const carryLights = vi.fn(() => putOut)
  const lights = new BuildingLights({ carryLights })
  // The silo has no window.
  const frames = [...Object.values(COOP_FRAME), ...Object.values(BARN_FRAME)].filter(
    (frame) => frame !== COOP_FRAME[BUILD_ID.silo],
  )
  const images = frames.map((frame) => building(frame))
  const site = building(COOP_FRAME[BUILD_ID.coop4], SCAFFOLD[BUILD_ID.coop4])

  lights.sync([...images, site, building('casa-pedra')])
  expect(frames.filter((frame) => !PIECE_LIGHTS[frame])).toEqual([])
  expect(carryLights.mock.calls).toEqual(images.map((image) => [image, PIECE_LIGHTS[image.name]]))

  site.frame.name = site.name
  lights.sync([...images.slice(1), site])
  expect(putOut).toHaveBeenCalledTimes(1)
  expect(carryLights).toHaveBeenCalledTimes(frames.length + 1)
  expect(carryLights).toHaveBeenLastCalledWith(site, PIECE_LIGHTS[site.name])
})
