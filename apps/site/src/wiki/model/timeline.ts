/**
 * What each Nível opens: one list of chips per Nível, built from the modules that own the unlock Níveis (the crop
 * ladder, the energy bar, the garden, the forge, repairs, buildings, machines, dishes, animals, the mine, fishing
 * spots and rods). A Nível with nothing has no row.
 */
import {
  AREA_TOOLS,
  BARN_ANIMAL,
  BUILD_NAME,
  CHEST_STEPS,
  CROPS,
  decorationById,
  FORGE_CRAFTS,
  FORGE_TOOLS,
  FORGE_UPGRADES,
  GARDEN_STEPS,
  COW_NIVEL,
  GOAT_NIVEL,
  HORSES,
  HORSE_WHISTLE,
  MINE_OPEN_LEVEL,
  ORCHARD,
  FISHING_SHOP,
  WORK_AREA_SHAPES,
  levelUnlocks,
  maxEnergyForLevel,
  type AreaTool,
} from '@ff2/shared'
import { FIRST_LEVEL, LAST_LEVEL } from '../constants'
import { jobKey } from '../itemLinks'
import { buildRows, machineRows } from './buildings'
import { carpentryPieces, decorationIcon } from './decorations'
import { ovenDishes, queueRows, stoveDishes } from './dishes'
import { OPEN_SPOTS } from './fishing'
import { repairRows } from './repairs'
import { CARPENTRY, AREA_SHAPE, AREA_TOOL_LABEL, UNLOCK, toolIcon, toolWithTier } from '../texts'

export interface Unlock {
  icon: string
  /** What it links to, when its picture is not the thing's own. */
  key?: string
  label: string
}

const isAreaTool = (tool: string): tool is AreaTool => (AREA_TOOLS as readonly string[]).includes(tool)

/** Seeds, energy and garden steps: the same list the level-up show reads. */
function levelUpUnlocks(level: number): Unlock[] {
  const out: Unlock[] = []
  for (const unlock of levelUnlocks(level - 1, level)) {
    if (unlock.kind === 'seed') {
      const crop = CROPS.find((candidate) => candidate.seedId === unlock.seedId)
      if (crop) out.push({ icon: unlock.seedId, label: UNLOCK.seed(crop.name) })
    } else if (unlock.kind === 'theft') {
      out.push({ icon: 'mao-pegar', label: UNLOCK.theft })
    } else if (unlock.kind === 'energy') {
      out.push({ icon: 'energia', label: UNLOCK.energy(unlock.amount, maxEnergyForLevel(level)) })
    } else if (unlock.kind === 'plot') {
      const step = GARDEN_STEPS.find((candidate) => candidate.level === level)
      if (step) out.push({ icon: 'cerca', label: UNLOCK.garden(step.cols, step.rows, step.plots) })
    }
  }
  return out
}

/** Forge tiers, and the work area a hoe or can tier opens with them. */
function forgeUnlocks(level: number): Unlock[] {
  const out: Unlock[] = []
  for (const tool of FORGE_TOOLS) {
    FORGE_UPGRADES[tool].forEach((step, index) => {
      if (step.level !== level) return
      const tier = index + 1
      out.push({ icon: toolIcon(tool, tier), label: toolWithTier(tool, tier) })
      const shape = WORK_AREA_SHAPES[tier]
      if (isAreaTool(tool) && shape) {
        out.push({ icon: toolIcon(tool, tier), label: UNLOCK.area(AREA_SHAPE[shape], AREA_TOOL_LABEL[tool]) })
      }
    })
  }
  return out
}

function worldUnlocks(level: number): Unlock[] {
  const out: Unlock[] = []
  for (const tree of ORCHARD)
    if (tree.level === level) out.push({ icon: tree.fruit, label: UNLOCK.fruitTree(tree.name) })
  for (const step of CHEST_STEPS) if (step.level === level) out.push({ icon: 'bau', label: UNLOCK.chest(step.slots) })
  for (const { spot, step } of queueRows())
    if (step.level === level) out.push({ icon: 'fila-maior', label: UNLOCK.cookingQueue(spot, step.places) })
  if (level === MINE_OPEN_LEVEL) out.push({ icon: 'desbloqueio-mina', label: UNLOCK.mine })
  for (const spot of OPEN_SPOTS) if (spot.level === level) out.push({ icon: 'mapa', label: UNLOCK.spot(spot.name) })
  for (const build of buildRows())
    if (build.nivel === level)
      out.push({ icon: build.icon, key: jobKey(build.id), label: UNLOCK.build(BUILD_NAME[build.id]) })
  for (const machine of machineRows())
    if (machine.nivel === level) out.push({ icon: machine.icon, label: UNLOCK.recipe(machine.name) })
  for (const dish of [...stoveDishes, ...ovenDishes])
    if (dish.level === level) out.push({ icon: dish.product, label: UNLOCK.dish(dish.name) })
  for (const horse of HORSES)
    if (horse.nivel === level)
      out.push({ icon: horse.icon, key: horse.id, label: UNLOCK.horse(horse.name, horse.kind) })
  if (level === HORSE_WHISTLE.nivel) out.push({ icon: HORSE_WHISTLE.itemId, label: HORSE_WHISTLE.name })
  if (level === COW_NIVEL) out.push({ icon: 'leite', key: BARN_ANIMAL.vaca, label: UNLOCK.cow })
  if (level === GOAT_NIVEL) out.push({ icon: 'leite-de-cabra', key: BARN_ANIMAL.cabra, label: UNLOCK.goat })
  for (const { itemId, level: from } of FORGE_CRAFTS)
    if (from === level) out.push({ icon: itemId, label: UNLOCK.craft(decorationById(itemId).name) })
  for (const offer of FISHING_SHOP) {
    if (offer.nivel === level) out.push({ icon: offer.itemId, label: offer.name })
  }
  return out
}

/** Everything Nível `level` opens, seeds first. */
export function unlocksAt(level: number): Unlock[] {
  const jobs = repairRows()
    .filter((job) => job.nivel === level)
    .map((job) => ({ icon: job.icon, key: job.key, label: UNLOCK.build(job.name) }))
  const decorations = carpentryPieces
    .filter((piece) => piece.nivel === level)
    .map((piece) => ({
      icon: decorationIcon(piece.id),
      key: piece.id,
      label: CARPENTRY.decoration(piece.name, !!piece.season),
    }))
  return [...levelUpUnlocks(level), ...forgeUnlocks(level), ...worldUnlocks(level), ...jobs, ...decorations]
}

export interface TimelineRow {
  level: number
  unlocks: Unlock[]
}

export function timeline(first = FIRST_LEVEL, last = LAST_LEVEL): TimelineRow[] {
  const rows: TimelineRow[] = []
  for (let level = first; level <= last; level++) {
    const unlocks = unlocksAt(level)
    if (unlocks.length > 0) rows.push({ level, unlocks })
  }
  return rows
}
