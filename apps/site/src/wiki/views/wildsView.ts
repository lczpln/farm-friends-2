/** "Mato, pedras e árvores": what grows loose on the farm, the tool each thing asks for and what it gives. */
import { BIOME_TEXT, type WildTool } from '@ff2/shared'
import { SECTION } from '../constants'
import { capitalized, duration, listed, number, percent, reis } from '../format'
import { GUIDE_SECTION } from '../guideTexts'
import { materialRows, wildFacts, wildRows } from '../model/wilds'
import { SECTION_TEXT, TIER_NAME, WILDS, toolIcon } from '../texts'
import { named } from './materials'
import { bullets, heading3, note, paper, seeAlso, table, wikiSection } from './section'

/** The scythe is the one tool that is never forged. */
function wildToolIcon(tool: WildTool | null, tier: number): string {
  if (!tool) return 'mao-catar'
  return tool === 'foice' ? tool : toolIcon(tool, tier)
}

export function wildsSection(): HTMLElement {
  const facts = wildFacts
  const rows = wildRows().map((row) => {
    const tool = row.tool ? (WILDS.tool[row.tool] ?? row.tool) : WILDS.hand
    const tier = TIER_NAME[row.minTier]
    return [
      WILDS.name[row.key] ?? row.key,
      named(wildToolIcon(row.tool, row.minTier), row.minTier > 0 && tier ? WILDS.tierOrBetter(tool, tier) : tool),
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
      table(WILDS.head, rows, { stack: true }),
    ),
    paper(
      heading3(WILDS.factsTitle, 'tora'),
      bullets([
        WILDS.axe,
        WILDS.stump(
          duration(facts.stumpRegrowMs.small),
          duration(facts.stumpRegrowMs.big),
          duration(facts.stumpSaplingMs),
        ),
        WILDS.regrow(duration(facts.twigsRegrowMs)),
        seeAlso(WILDS.pace, SECTION.farms, GUIDE_SECTION.fazendas.title),
        WILDS.stumpSeed(percent(facts.stumpSeedOdds)),
        WILDS.weedsSeed(percent(facts.weedsSeedOdds)),
        WILDS.plant(facts.plantEnergy),
        WILDS.plantGrow(duration(facts.seed.sproutAtMs), duration(facts.seed.saplingAtMs), duration(facts.seed.growMs)),
        WILDS.plantBig(duration(facts.bigSeed.growMs)),
        WILDS.storm(facts.stormTwigsMin, facts.stormTwigsMax, percent(facts.stormTreeOdds)),
      ]),
      heading3(WILDS.pricesTitle, 'moeda'),
      table(
        WILDS.pricesHead,
        materialRows().map(({ id, name, sellPrice, from, biome }) => [
          named(id, name),
          biome
            ? WILDS.fromFarm(BIOME_TEXT[biome].name)
            : capitalized(listed(from.map((key) => WILDS.name[key]!.toLowerCase()))),
          reis(sellPrice),
        ]),
        { stack: true, about: materialRows().map((material) => material.id) },
      ),
      note(WILDS.pricesNote),
    ),
  )
}
