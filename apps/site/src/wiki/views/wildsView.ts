/** "Mato, pedras e árvores": what grows loose on the farm, the tool each thing asks for and what it gives. */
import { SECTION } from '../constants'
import { duration, number, percent, reis } from '../format'
import { GUIDE_SECTION } from '../guideTexts'
import { materialPrices, wildFacts, wildRows } from '../model/wilds'
import { SECTION_TEXT, TIER_NAME, WILDS } from '../texts'
import { named } from './materials'
import { bullets, heading3, note, paper, seeAlso, table, wikiSection } from './section'

export function wildsSection(): HTMLElement {
  const facts = wildFacts
  const rows = wildRows().map((row) => {
    const tool = row.tool ? (WILDS.tool[row.tool] ?? row.tool) : WILDS.hand
    const tier = TIER_NAME[row.minTier]
    return [
      WILDS.name[row.key] ?? row.key,
      row.minTier > 0 && tier ? WILDS.tierOrBetter(tool, tier) : tool,
      number(row.hits),
      number(row.energyPerHit),
      named(row.dropId, WILDS.drop(row.dropName, row.dropMin, row.dropMax)),
    ]
  })
  return wikiSection(
    SECTION.wilds,
    SECTION_TEXT.mato.title,
    SECTION_TEXT.mato.icon,
    paper(
      heading3(SECTION_TEXT.mato.title, SECTION_TEXT.mato.icon),
      note(SECTION_TEXT.mato.intro),
      table(WILDS.head, rows, { stack: true, numeric: 'all' }),
    ),
    paper(
      heading3(WILDS.factsTitle, 'tora'),
      bullets([
        WILDS.axe,
        WILDS.stump(duration(facts.stumpRegrowMs), duration(facts.stumpSaplingMs)),
        WILDS.regrow(duration(facts.twigsRegrowMs)),
        seeAlso(WILDS.pace, SECTION.farms, GUIDE_SECTION.fazendas.title),
        WILDS.stumpSeed(percent(facts.stumpSeedOdds)),
        WILDS.weedsSeed(percent(facts.weedsSeedOdds)),
        WILDS.plant(facts.plantEnergy),
        WILDS.plantGrow(duration(facts.seedSproutAtMs), duration(facts.seedSaplingAtMs), duration(facts.seedGrowMs)),
        WILDS.storm(facts.stormTwigsMin, facts.stormTwigsMax, percent(facts.stormTreeOdds)),
      ]),
      heading3(WILDS.pricesTitle, 'moeda'),
      table(
        WILDS.pricesHead,
        materialPrices.map((material) => [named(material.id, material.name), reis(material.sellPrice)]),
      ),
      note(WILDS.pricesNote),
    ),
  )
}
