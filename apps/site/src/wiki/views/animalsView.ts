/** "Galinheiro e celeiro": the animals, what they eat and what they give. */
import { SECTION } from '../constants'
import { el } from '../dom'
import { listed, number, reis, times } from '../format'
import { barnAnimalRows, barnFacts, coopFacts } from '../model/animals'
import { GUIDE_SECTION } from '../guideTexts'
import { itemId } from '../itemLinks'
import { ANIMALS, SECTION_TEXT } from '../texts'
import { named } from './materials'
import { bullets, heading3, note, paper, seeAlso, table, wikiSection } from './section'

const list = (values: readonly number[]): string => listed(values.map((value) => number(value)))

export function animalsSection(): HTMLElement {
  const coop = coopFacts
  const barn = barnFacts
  const animals = barnAnimalRows().map((row) => [
    named(ANIMALS.milkIcon[row.kind] ?? 'leite', ANIMALS.name[row.kind] ?? row.kind),
    number(row.level),
    reis(row.price),
    reis(row.milkPrice),
    reis(row.cheesePrice),
  ])
  return wikiSection(
    SECTION.animals,
    SECTION_TEXT.bichos.title,
    SECTION_TEXT.bichos.icon,
    paper(
      heading3(ANIMALS.coopTitle, 'ovo'),
      note(SECTION_TEXT.bichos.intro),
      bullets([
        ANIMALS.coopSizes(list(coop.sizes)),
        ANIMALS.hen(reis(coop.henPrice)),
        ANIMALS.racao(reis(coop.racaoPrice), coop.racaoPerMilho, coop.racaoPerCapim),
        ANIMALS.silo(coop.silo),
        ANIMALS.meal(coop.portionsPerMeal),
        el('span', { id: itemId('ovo') }, ANIMALS.egg(reis(coop.eggPrice), coop.eggsPerNest)),
        seeAlso(ANIMALS.cook, SECTION.cooking, GUIDE_SECTION.cozinha.title),
        ANIMALS.streak(list(coop.streakSteps.slice(1))),
        seeAlso(ANIMALS.buildLink, SECTION.buildings, GUIDE_SECTION.construcoes.title),
      ]),
    ),
    paper(
      heading3(ANIMALS.barnTitle, 'leite'),
      bullets([
        ANIMALS.barnSizes(list(barn.sizes)),
        ANIMALS.milking(barn.milkPerMilking),
        ANIMALS.cheese(times(barn.cheeseFactor)),
      ]),
      table(ANIMALS.barnHead, animals, {
        stack: true,
        about: barnAnimalRows().map((row) => ANIMALS.milkIcon[row.kind] ?? 'leite'),
      }),
    ),
  )
}
