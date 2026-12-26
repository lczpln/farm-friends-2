import type { GameAudio } from '../../audio/GameAudio'
import { SOUND } from '../../constants/audio'
import { XP_LABEL } from '../../constants/ui'
import type { FarmHud } from '../FarmHud'
import type { FloatingLabels, LabelLook } from '../kit/FloatingLabels'
import type { ScreenPoint } from '../kit/FlyingIcons'
import type { LabelFlight } from '../kit/LabelFlight'
import type { LevelUpCelebration } from '../levelUp/LevelUpCelebration'

/** Every "+N XP", wherever it was earned: it rises, flies into the Nível medal and fills its ring. */
export class XpFlight {
  constructor(
    private readonly parts: {
      labels: FloatingLabels
      hud: FarmHud
      audio: GameAudio
      levelUp: LevelUpCelebration
    },
  ) {}

  /** "+N XP" rises at `at`, holds, then flies into the Nível medal. */
  fly(xp: number, at: ScreenPoint, look: Omit<LabelLook, 'flyMs'>): LabelFlight {
    const { labels, hud, audio } = this.parts
    return labels.riseThenFly(
      XP_LABEL.text(xp),
      at,
      () => hud.levelCentre(),
      { ...look, flyMs: XP_LABEL.flyMs },
      { tag: () => audio.play(SOUND.confirm, XP_LABEL.bonus.semitones), land: () => this.landed() },
    )
  }

  /** XP is in the ring: it fills, and a new Nível may start its show. */
  landed(): void {
    const { hud, audio, levelUp } = this.parts
    hud.pulseLevel()
    audio.play(SOUND.xpIn)
    levelUp.xpLanded()
  }
}
