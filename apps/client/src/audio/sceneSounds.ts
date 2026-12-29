import { BIOMES } from '@ff2/shared'
import {
  BOARDED_MOUTH_SOUND,
  CART_SOUND,
  ENTRY_MUSIC,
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
import { FarmSoundscape } from '../farm/FarmSoundscape'
import { PlaceSoundscape } from './PlaceSoundscape'
import { WeatherSounds } from './WeatherSounds'

/** The interface sounds the mine uses (no soundscape of its own yet). */
export const MINE_UI_SOUNDS = [
  SOUND.bubbles,
  SOUND.paperTears,
  SOUND.paperCloses,
  SOUND.tap,
  SOUND.denied,
  SOUND.open,
  SOUND.close,
  SOUND.mapReady,
  SOUND.confirm,
  SOUND.itemIn,
  SOUND.notification,
  SOUND.pickaxe,
  SOUND.rockBreaks,
  SOUND.crystalTall,
  SOUND.crystalLow,
  SOUND.bat,
  SOUND.batFlock,
  ...Object.values(CART_SOUND),
]

/** The interface sounds the village uses, besides its soundscape (constants/audio.ts VILLAGE_SOUNDS). */
const VILLAGE_UI_SOUNDS = [
  SOUND.drawWater,
 SOUND.windChime,
  SOUND.anaGreeting,
  SOUND.bubbles,
  SOUND.paperTears,
  SOUND.paperCloses,
  SOUND.tap,
  SOUND.cat,
  SOUND.sneeze,
  SOUND.denied,
  SOUND.open,
  SOUND.close,
  SOUND.mapReady,
  SOUND.coin,
  SOUND.sell,
  SOUND.buy,
  // Friends (#165): the sheet's answers and the notices from the room.
  SOUND.confirm,
  SOUND.itemIn,
  SOUND.notification,
  // The donation box (#174): a goal reached; the Golden Book (#175): a name written.
  SOUND.levelUp,
  SOUND.chapter,
  // The order board (#194): its tickets pinned, the stamp, the stub torn off, an order delivered.
  SOUND.pieceLand,
  SOUND.repairSeal,
  SOUND.letter,
  SOUND.mission,
  SOUND.xpIn,
]

export function villageSoundIds(): string[] {
  const voices = [...new Set(Object.values(VILLAGE_NPC_VOICE).map((voice) => voice.id))]
  return [
    ...VILLAGE_UI_SOUNDS,
    RESTORATION.bell,
    RESTORATION.jingle,
    ...voices,
    ...SPEECH_SOUNDS.map((sound) => sound.id),
    ...PlaceSoundscape.soundIds(VILLAGE_SOUNDS),
    ...WeatherSounds.soundIds(),
  ]
}

/** Precache every place, including the biomes and decorations absent from this player's farm. */
export function sceneSoundIds(): string[] {
  return [
    ENTRY_MUSIC,
    NPC_VOICE.uncle,
    ...BIOMES.flatMap((biome) => FarmSoundscape.soundIds(biome)),
    ...Object.values(DECOR_SOUND),
    ...TRAIL_UI_SOUNDS,
    ...MINE_UI_SOUNDS,
    BOARDED_MOUTH_SOUND,
    ...villageSoundIds(),
    // These play sites exist even though the farm does not currently queue their audio in Phaser.
    ...Object.values(CHEST.sounds),
    DANILO_VOICE.id,
  ]
}
