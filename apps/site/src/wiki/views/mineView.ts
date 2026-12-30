/** "Mina": the floors, the rocks, what each ore asks for and the ore odds of every floor. */
import { itemOfOre, PICKAXE_TIER_LEVEL, type MineOre } from '@ff2/shared'
import { SECTION } from '../constants'
import { el, icon } from '../dom'
import { listed, number, percent, reis } from '../format'
import { floorOdds, GEM_FROM_FLOOR, mineFacts, oreRows, PICKAXE_TIERS } from '../model/mine'
import { MINE, SECTION_TEXT, TIER_NAME, toolIcon, toolWithTier } from '../texts'
import { named } from './materials'
import { bullets, heading3, note, paper, table, wikiSection } from './section'

function pickaxeCell(tier: number): HTMLElement {
  const level = PICKAXE_TIER_LEVEL[tier]
  return named(toolIcon('picareta', tier), MINE.pickaxe(TIER_NAME[tier] ?? '', level))
}

/** A column's picture over its short name, narrow enough for five side by side on a phone. */
const pictureHead = (iconId: string, name: string, title?: string): HTMLElement =>
  el('span', { class: 'wk-coluna', title }, icon(iconId), name)

const pickaxeHead = (tier: number): HTMLElement =>
  pictureHead(toolIcon('picareta', tier), TIER_NAME[tier] ?? '', toolWithTier('picareta', tier))

/** The chance of each of `ores` on every floor. */
function oddsTable(floors: ReturnType<typeof floorOdds>, ores: readonly MineOre[]): HTMLElement {
  return table(
    [MINE.floor, ...ores.map((ore) => pictureHead(itemOfOre(ore), MINE.oreShort[ore]))],
    floors.map(({ floor, odds }) => [String(floor), ...ores.map((ore) => number(odds[ore], 1))]),
    { numeric: 'all' },
  )
}

export function mineSection(): HTMLElement {
  const facts = mineFacts
  const ores = oreRows().map((row) => [
    named(row.icon, row.itemName),
    MINE.floorRange(row.floors.first, row.floors.last),
    MINE.yield(row.yield.min, row.yield.max),
    pickaxeCell(row.pickaxeTier),
    reis(row.price),
  ])
  const hits = oreRows().map((row) => [
    named(row.icon, row.itemName),
    ...row.hits.map((count) => (count === undefined ? MINE.tooWeak : number(count))),
  ])
  const gemFloors = floorOdds().filter(({ floor }) => floor >= GEM_FROM_FLOOR.amethyst)
  return wikiSection(
    SECTION.mine,
    SECTION_TEXT.mina.title,
    SECTION_TEXT.mina.icon,
    paper(
      heading3(MINE.exploreTitle, 'desbloqueio-mina'),
      bullets([
        MINE.open(facts.openLevel),
        MINE.floors(facts.floors, listed(facts.cartStops.map((stop) => number(stop)))),
        MINE.wayOut(facts.entranceFloor),
        MINE.passage(facts.passage.hits, facts.passage.energyPerHit),
        MINE.share(facts.floorPlayers),
      ]),
      heading3(MINE.rocksTitle, 'pedra'),
      bullets([
        MINE.rocks(facts.rocks, percent(facts.bigShare)),
        MINE.gems(GEM_FROM_FLOOR),
        MINE.hits,
        MINE.big(facts.bigAdds.hits, facts.bigAdds.units),
        MINE.energy(facts.energyPerHit),
        MINE.reset(facts.rerollHour),
      ]),
      table(MINE.oreHead, ores, {
        stack: true,
        about: oreRows().map((row) => (row.ore === 'stone' ? undefined : row.icon)),
      }),
      heading3(MINE.hitsTitle),
      table([MINE.hitsRock, ...PICKAXE_TIERS.map(pickaxeHead)], hits, { tight: true }),
      note(MINE.hitsNote),
      heading3(MINE.oddsTitle),
      oddsTable(floorOdds(), ['copper', 'silver', 'gold', 'stone']),
      note(MINE.oddsNote),
      heading3(MINE.gemOddsTitle),
      oddsTable(gemFloors, ['amethyst', 'topaz', 'diamond']),
    ),
  )
}
