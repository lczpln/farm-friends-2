import { expect, it, vi } from 'vitest'
import { ENTRY_MUSIC, FARM_MUSIC, SETUP_MUSIC_SHARE } from '../constants/audio'
import { playSetupMusic } from './setupMusic'

vi.mock('../debug/debugFlags', () => ({ DEBUG_LIGHT_MINUTE: undefined }))

it.each([
  { hour: 12, wanted: FARM_MUSIC.day, other: FARM_MUSIC.night },
  { hour: 22, wanted: FARM_MUSIC.night, other: FARM_MUSIC.day },
])("plays the farm's music of $hour h softly and ends the theme and the other hour's", ({ hour, wanted, other }) => {
  const audio = { playAcrossScenes: vi.fn(), stopAcrossScenes: vi.fn() }
  playSetupMusic(audio, hour * 60)
  expect(audio.playAcrossScenes.mock.calls).toEqual([[wanted, SETUP_MUSIC_SHARE]])
  expect(audio.stopAcrossScenes.mock.calls).toEqual([[ENTRY_MUSIC], [other]])
})
