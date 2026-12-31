import type { FieldOrigin } from '@ff2/shared'
import type { MapParts } from '../../scenes/base/MapParts'
import type { EnergyCostTag } from '../../ui/EnergyCostTag'
import type { ToolChip } from '../../ui/hud/ToolChip'
import type { AmbientLife } from '../../world/AmbientLife'
import type { BuildingLights } from '../BuildingLights'
import type { FarmSession } from '../FarmSession'
import type { FarmUi } from '../FarmUi'

/** What the farm's map (`FarmScene`) hands to its sections, beside what every map hands to its pieces. */
export interface FarmMap extends MapParts {
  /** The doc in play and what it may do here: the owner's farm, or a visitor's own numbers. */
  readonly session: FarmSession
  /** Where the first garden lay as the map was drawn. */
  readonly fieldOrigin: FieldOrigin | undefined
  readonly ui: FarmUi
  readonly chip: ToolChip
  readonly costTag: EnergyCostTag
  readonly ambient: AmbientLife
  readonly buildingLights: BuildingLights
}
