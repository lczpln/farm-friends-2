import type { MinePassageView, MineRock, MineRockView } from '@ff2/shared'

/** The parts of the mine room's state its floor reads. */
export interface MineStateView {
  floor?: number
  rocks?: Map<string, MineRockView>
  /** The floor's passage rock (#183). */
  passage?: MinePassageView
}

/** The room's rocks as the shared rules read them. */
export function rocksOfState(state: MineStateView): MineRock[] {
  return [...(state.rocks?.entries() ?? [])].map(([id, rock]) => ({
    id: Number(id),
    ore: rock.ore,
    size: rock.size,
    x: rock.x,
    y: rock.y,
  }))
}
