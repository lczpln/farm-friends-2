/** "Galinheiro e celeiro": the animals, what they eat and what they give. */
import { SECTION } from '../constants'
import { listed, number, reis, times } from '../format'
import { animalProducts, barnAnimalRows, barnFacts, coopFacts } from '../model/animals'
import { GUIDE_SECTION } from '../guideTexts'
import { ANCHOR, PRICED_GROUP, itemId } from '../itemLinks'
import { ANIMALS, SALE, SECTION_TEXT } from '../texts'
import { named } from './materials'
import { bullets, heading3, note, paper, seeAlso, table, wikiSection } from './section'
import { starCells, starHead } from './starPrices'

const list = (values: readonly number[]): string => listed(values.map((value) => number(value)))

export function animalsSection(): HTMLElement {
  const coop = coopFacts
  const barn = barnFacts
  const animals = barnAnimalRows().map((row) => [
    named(ANIMALS.milkIcon[row.kind] ?? 'leite', ANIMALS.name[row.kind] ?? row.kind, row.kind),
    number(row.level),
    reis(row.price),
  ])
  const products = animalProducts.map((item) => [named(item.id, item.name), ...starCells(SALE.label, item.sellPrice)])
  return wikiSection(
    SECTION.animals,
    SECTION_TEXT.bichos.title,
    SECTION_TEXT.bichos.icon,
    paper(
      heading3(ANIMALS.feedTitle, 'racao'),
      note(SECTION_TEXT.bichos.intro),
      bullets([
        ANIMALS.meal(coop.portionsPerMeal),
        ANIMALS.racao(reis(coop.racaoPrice), coop.racaoPerMilho, coop.racaoPerCapim),
        ANIMALS.silo(coop.silo),
        seeAlso(ANIMALS.buildLink, itemId(ANCHOR.builds), SECTION_TEXT.carpintaria.title),
      ]),
      heading3(ANIMALS.coopTitle, 'ovo'),
      bullets([ANIMALS.coopSizes(list(coop.sizes)), ANIMALS.hen(reis(coop.henPrice)), ANIMALS.nest(coop.eggsPerNest)]),
    ),
    paper(
      heading3(ANIMALS.barnTitle, 'leite'),
      bullets([ANIMALS.barnSizes(list(barn.sizes)), ANIMALS.milking(barn.milkPerMilking)]),
      table(ANIMALS.barnHead, animals, { stack: true, about: barnAnimalRows().map((row) => row.kind) }),
    ),
    paper(
      heading3(ANIMALS.productsTitle, 'queijo', PRICED_GROUP.animalProducts),
      bullets([
        ANIMALS.streak(list(coop.streakSteps.slice(1))),
        ANIMALS.cheese(times(barn.cheeseFactor)),
        ANIMALS.mayonnaise(times(barn.mayonnaiseFactor)),
        seeAlso(ANIMALS.cook, SECTION.cooking, GUIDE_SECTION.cozinha.title),
      ]),
      table(starHead(ANIMALS.productsHead, SALE.label), products, {
        stack: true,
        about: animalProducts.map((item) => item.id),
      }),
    ),
  )
}
