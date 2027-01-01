/** "Cozinha e forno": where and how to cook, what eating gives and every recipe of the stove and of the oven. */
import { COOKING_START_PLACES, MINUTE_MS, REPAIRS } from '@ff2/shared'
import { SECTION } from '../constants'
import { durationLabel, el } from '../dom'
import { duration, number, percent, reis } from '../format'
import { COOKING, GUIDE_SECTION, START } from '../guideTexts'
import { ANCHOR, PRICED_GROUP, itemId } from '../itemLinks'
import { ovenDishes, queueRows, stoveDishes, type DishRow } from '../model/dishes'
import { SALE, SECTION_TEXT } from '../texts'
import { materialList, named } from './materials'
import { bullets, heading3, paper, seeAlso, table, wikiSection } from './section'
import { starCells, starHead } from './starPrices'

function recipeTable(dishes: readonly DishRow[]): HTMLElement {
  const rows = dishes.map((dish) => [
    named(dish.product, dish.name),
    number(dish.level),
    materialList(dish.materials),
    durationLabel(duration(dish.minutes * MINUTE_MS)),
    `+${number(dish.energy)}`,
    percent(dish.satiety),
    number(dish.xp),
    ...starCells(SALE.label, dish.price),
  ])
  return table(starHead(COOKING.head, SALE.label), rows, {
    stack: true,
    about: dishes.map((dish) => dish.product),
    rowSearch: COOKING.search,
  })
}

function queueTable(): HTMLElement {
  const rows = queueRows().map(({ spot, step }) => [
    COOKING.queueSpot[spot],
    number(step.level),
    number(step.places),
    reis(step.price),
  ])
  return table(COOKING.queueHead, rows, { rowSearch: COOKING.queueSearch })
}

export function cookingSection(): HTMLElement {
  const { title, icon } = GUIDE_SECTION.cozinha
  return wikiSection(
    SECTION.cooking,
    title,
    icon,
    paper(
      el('p', {}, COOKING.intro),
      heading3(COOKING.placesTitle),
      bullets([
        COOKING.stove(REPAIRS.casa[0]!.nivel),
        COOKING.oven(REPAIRS.forno[0]!.nivel),
        seeAlso(COOKING.order, SECTION.repairs, SECTION_TEXT.carpintaria.title),
      ]),
      heading3(COOKING.howTitle),
      bullets([
        ...COOKING.how,
        seeAlso(COOKING.alerts, itemId(ANCHOR.notifications), START.alertsTitle),
        seeAlso(COOKING.fish, itemId(PRICED_GROUP.fish), SECTION_TEXT.pesca.title),
      ]),
      heading3(COOKING.queueTitle),
      bullets(COOKING.queue(COOKING_START_PLACES)),
      queueTable(),
      heading3(COOKING.starsTitle),
      bullets(COOKING.stars),
      heading3(COOKING.eatTitle),
      bullets(COOKING.eat),
    ),
    paper(
      heading3(COOKING.stoveRecipes, undefined, PRICED_GROUP.dishes),
      recipeTable(stoveDishes),
      heading3(COOKING.ovenRecipes),
      recipeTable(ovenDishes),
    ),
  )
}
