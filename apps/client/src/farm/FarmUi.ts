import type { GameAudio } from '../audio/GameAudio'
import type { MapFeedback } from './mapFeedback'
import type { BagPanel } from '../ui/BagPanel'
import type { EnergyCostTag } from '../ui/EnergyCostTag'
import type { FarmHud } from '../ui/FarmHud'
import type { GiftFlow } from '../ui/friends/GiftFlow'
import type { ToolChip } from '../ui/hud/ToolChip'
import type { Toast } from '../ui/kit/Toast'
import type { FarmBagViews } from './bagViews'

/** What hangs over the farm, for the buildings and machines that speak through it. `FarmScene` hands out the map's own. */
export interface FarmUi extends Pick<MapFeedback, 'levelUp' | 'flying' | 'labels'> {
  audio: GameAudio
  hud: FarmHud
  chip: ToolChip
  costTag: EnergyCostTag
  bagViews: FarmBagViews
  bag: BagPanel
  gifts: GiftFlow
  toast: Toast
}
