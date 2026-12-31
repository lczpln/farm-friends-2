import { BIOMES } from '@ff2/shared'
import {
  BOARDED_MOUTH_SOUND,
  CART_SOUND,
  ENTRY_MUSIC,
  farmSounds,
  NPC_VOICE,
  SOUND,
  SPEECH_SOUNDS,
  VILLAGE_NPC_VOICE,
  VILLAGE_SOUNDS,
} from '../constants/audio'
import { CHEST } from '../constants/chest'
import { DANILO_VOICE } from '../constants/danilo'
import { DECOR_SOUND } from '../constants/decorationMotion'
import { RESTORATION } from '../constants/donation'
import { TRAIL_UI_SOUNDS } from '../constants/trail'
import { WEATHER_SOUND } from '../constants/weather'
import { PlaceSoundscape } from './PlaceSoundscape'
import { WeatherSounds } from './WeatherSounds'

/** What the basics of every map play (`scenes/base/MapScene`): the interface, the steps, the rod, a harvest and a new Nível. */
export const MAP_SOUNDS = [
  ...TRAIL_UI_SOUNDS,
  SOUND.stepGrass,
  SOUND.stepPuddle,
  SOUND.toolTaken,
  SOUND.toolStowed,
  SOUND.bobberSplash,
  SOUND.drawWater,
  SOUND.water,
  SOUND.buy,
  SOUND.xpIn,
  SOUND.levelUp,
]

/** What the mine's own things sound like. */
export const MINE_SOUNDS = [
  SOUND.pickaxe,
  SOUND.rockBreaks,
  SOUND.crystalTall,
  SOUND.crystalLow,
  SOUND.bat,
  SOUND.batFlock,
  ...Object.values(CART_SOUND),
]

/** What the village's own things sound like, besides its soundscape (constants/audio.ts VILLAGE_SOUNDS). */
const VILLAGE_OWN_SOUNDS = [
  SOUND.windChime,
  SOUND.anaGreeting,
  SOUND.cat,
  SOUND.sneeze,
  SOUND.doorOpen,
  // The Golden Book (#175): a name written.
  SOUND.chapter,
  // The order board (#194): the stamp, an order delivered.
  SOUND.repairSeal,
  SOUND.mission,
]

/** Every id a farm of this biome may play. */
export function farmSoundIds(biome: string): string[] {
  return [
    ...Object.values(SOUND),
    ...PlaceSoundscape.soundIds(farmSounds(biome)),
    ...Object.values(CHEST.sounds),
    // A storm blows a tree down on the farm only (#305).
    WEATHER_SOUND.treeCracks,
    WEATHER_SOUND.trunkLands,
  ]
}

export function villageSoundIds(): string[] {
  const voices = [...new Set(Object.values(VILLAGE_NPC_VOICE).map((voice) => voice.id))]
  return [
    ...VILLAGE_OWN_SOUNDS,
    RESTORATION.bell,
    RESTORATION.jingle,
    ...voices,
    ...SPEECH_SOUNDS.map((sound) => sound.id),
    ...PlaceSoundscape.soundIds(VILLAGE_SOUNDS),
  ]
}

/** Precache every place, including the biomes and decorations absent from this player's farm. */
export function sceneSoundIds(): string[] {
  return [
    ENTRY_MUSIC,
    NPC_VOICE.uncle,
    ...BIOMES.flatMap((biome) => farmSoundIds(biome)),
    ...Object.values(DECOR_SOUND),
    ...MAP_SOUNDS,
    ...MINE_SOUNDS,
    BOARDED_MOUTH_SOUND,
    ...villageSoundIds(),
    ...WeatherSounds.soundIds(),
    // These play sites exist even though the farm does not currently queue their audio in Phaser.
    ...Object.values(CHEST.sounds),
    DANILO_VOICE.id,
  ]
}
