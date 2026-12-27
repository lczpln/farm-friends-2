/** "Mina": the floors, the rocks, what each ore asks for and the ore odds of every floor. */
import { PICKAXE_TIER_LEVEL } from '@ff2/shared'
import { SECTION } from '../constants'
import { el, icon } from '../dom'
import { listed, number, percent, reis } from '../format'
import { floorOdds, GEM_FROM_FLOOR, mineFacts, oreRows, PICKAXE_TIERS } from '../model/mine'
import { MINE, SECTION_TEXT, TIER_NAME, toolIcon, toolWithTier } from '../texts'
import { bullets, heading3, note, paper, table, wikiSection } from './section'

function pickaxeCell(tier: number): HTMLElement {
  const level = PICKAXE_TIER_LEVEL[tier]
  return el('span', { class: 'wk-nome' }, icon(toolIcon('picareta', tier)), MINE.pickaxe(TIER_NAME[tier] ?? '', level))
}

/** A column of the blows table: the pickaxe's picture over its metal, narrow enough for four side by side on a phone. */
function pickaxeHead(tier: number): HTMLElement {
  const name = TIER_NAME[tier] ?? ''
  return el(
    'span',
    { class: 'wk-picareta', title: toolWithTier('picareta', tier) },
    icon(toolIcon('picareta', tier)),
    name,
  )
}

export function mineSection(): HTMLElement {
  const facts = mineFacts
  const ores = oreRows().map((row) => [
    row.itemName,
    MINE.yield(row.yield.min, row.yield.max),
    pickaxeCell(row.pickaxeTier),
    row.price === undefined ? MINE.notSold : reis(row.price),
  ])
  const hits = oreRows().map((row) => [
    row.itemName,
    ...row.hits.map((count) => (count === undefined ? MINE.tooWeak : number(count))),
  ])
  const odds = floorOdds().map(({ floor, odds: share }) => [
    String(floor),
    number(share.copper, 1),
    number(share.silver, 1),
    number(share.gold, 1),
    number(share.stone, 1),
  ])
  const gemOdds = floorOdds()
    .filter(({ floor }) => floor >= GEM_FROM_FLOOR.amethyst)
    .map(({ floor, odds: share }) => [
      String(floor),
      number(share.amethyst, 1),
      number(share.topaz, 1),
      number(share.diamond, 1),
    ])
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
      table(MINE.oreHead, ores, { stack: true }),
      heading3(MINE.hitsTitle),
      table([MINE.hitsRock, ...PICKAXE_TIERS.map(pickaxeHead)], hits),
      note(MINE.hitsNote),
      heading3(MINE.oddsTitle),
      table(MINE.oddsHead, odds, { numeric: 'all' }),
      note(MINE.oddsNote),
      heading3(MINE.gemOddsTitle),
      table(MINE.gemOddsHead, gemOdds, { numeric: 'all' }),
    ),
  )
}
