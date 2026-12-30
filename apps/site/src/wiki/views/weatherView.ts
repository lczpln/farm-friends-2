/** "Clima": what rain, heat and frost do to the garden, and how to read the sky. */
import { SECTION } from '../constants'
import { el, icon } from '../dom'
import { duration, hours, listed, number, percent } from '../format'
import { GUIDE_SECTION, PLACES, WEATHER } from '../guideTexts'
import { ANCHOR, itemId } from '../itemLinks'
import { wateringFacts } from '../model/crops'
import { instrumentRows, weatherFacts } from '../model/weather'
import { bullets, heading3, paper, seeAlso, table, wikiSection } from './section'

export function weatherSection(): HTMLElement {
  const facts = weatherFacts
  const text = GUIDE_SECTION.clima
  return wikiSection(
    SECTION.weather,
    text.title,
    text.icon,
    paper(
      el('p', {}, WEATHER.intro),
      heading3(WEATHER.effectTitle, 'broto'),
      bullets([
        WEATHER.rain,
        WEATHER.dry(hours(wateringFacts.floorMs), hours(wateringFacts.maxMs)),
        WEATHER.dew(duration(facts.dewMs)),
        WEATHER.temperature(facts.meanDays, percent(facts.slowest)),
        WEATHER.hatesRain(facts.meanDays, listed(facts.hatesRain)),
        WEATHER.frost(listed(facts.hardy)),
        WEATHER.shelter,
      ]),
      heading3(WEATHER.moreTitle, 'tempestade-dia'),
      bullets([
        WEATHER.storm,
        WEATHER.fish,
        WEATHER.moon,
        seeAlso(WEATHER.forest, itemId(ANCHOR.hill), PLACES.hillTitle),
      ]),
    ),
    paper(
      heading3(WEATHER.readTitle, 'termometro'),
      bullets([WEATHER.clock, WEATHER.uncle], 'previsão'),
      table(
        WEATHER.toolsHead,
        instrumentRows().map(({ id, level }) => {
          const tool = WEATHER.tool[id]
          return [el('span', { class: 'wk-nome' }, icon(tool.icon), tool.name), number(level), tool.from, tool.shows]
        }),
        { stack: true },
      ),
    ),
  )
}
