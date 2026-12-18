/** "Mina": the floors, the rocks, what each ore asks for and the ore odds of every floor. */
import { PICKAXE_TIER_LEVEL } from '@ff2/shared'
import { SECTION } from '../constants'
import { el, icon } from '../dom'
import { number } from '../format'
import { floorOdds, mineFacts, oreRows } from '../model/mine'
import { MINE, SECTION_TEXT, TIER_NAME, toolIcon } from '../texts'
import { bullets, heading3, note, paper, table, wikiSection } from './section'

function pickaxeCell(tier: number): HTMLElement {
  const level = PICKAXE_TIER_LEVEL[tier]
  return el('span', { class: 'wk-nome' }, icon(toolIcon('picareta', tier)), MINE.pickaxe(TIER_NAME[tier] ?? '', level))
}

export function mineSection(): HTMLElement {
  const facts = mineFacts
  const ores = oreRows().map((row) => [
    row.itemName,
    MINE.size[row.size],
    number(row.hits),
    MINE.yield(row.yield.min, row.yield.max),
    pickaxeCell(row.pickaxeTier),
  ])
  const odds = floorOdds().map(({ floor, odds: share }) => [
    String(floor),
    number(share.copper, 1),
    number(share.silver, 1),
    number(share.gold, 1),
    number(share.stone, 1),
  ])
  return wikiSection(
    SECTION.mine,
    SECTION_TEXT.mina.title,
    SECTION_TEXT.mina.icon,
    paper(
      heading3(SECTION_TEXT.mina.title, 'desbloqueio-mina'),
      bullets([
        MINE.open(facts.openLevel),
        MINE.floors(facts.floors, facts.floorsPerBand, facts.cartStops.join(', ')),
        MINE.rocks(facts.rocks.small, facts.rocks.big, facts.hits.small, facts.hits.big),
        MINE.reset(facts.rerollHour),
        MINE.energy(facts.energyPerHit),
        MINE.passage(facts.passage.hits, facts.passage.energyPerHit),
        MINE.share(facts.floorPlayers),
      ]),
      table(MINE.oreHead, ores, { stack: true }),
      heading3(MINE.oddsTitle),
      table(MINE.oddsHead, odds, { numeric: 'all' }),
      note(MINE.oddsNote),
    ),
  )
}
