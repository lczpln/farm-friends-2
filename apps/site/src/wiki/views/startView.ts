/** "Como começar": the first day, the controls and what each hour of the day turns. */
import { MAX_WAITING_CHORES, STARTING_REIS } from '@ff2/shared'
import { SECTION } from '../constants'
import { duration, listed, number, reis } from '../format'
import { GUIDE_SECTION, START } from '../guideTexts'
import { DAY_HOURS, firstCrop, starterSeeds, type RoutineTime } from '../model/routine'
import { bullets, heading3, note, pair, paper, steps, table, wikiSection } from './section'

const ROUTINE = Object.keys(DAY_HOURS) as RoutineTime[]

export function startSection(): HTMLElement {
  const { title, icon } = GUIDE_SECTION.comeco
  const { day, meanwhile, controls, desktop } = START
  const { tap, paint, queue, queueOrder, ...looking } = controls
  const byTouch = [tap, paint, queue(number(MAX_WAITING_CHORES)), queueOrder, ...Object.values(looking)]
  const seeds = listed(starterSeeds().map((seed) => `${number(seed.qty)} sementes de ${seed.name.toLowerCase()}`))
  return wikiSection(
    SECTION.start,
    title,
    icon,
    paper(
      heading3(START.dayTitle, 'semente'),
      steps([
        day.plant(reis(STARTING_REIS), seeds),
        day.water,
        day.wait(firstCrop.name, duration(firstCrop.growMs)),
        day.harvest,
        day.sell,
        day.again,
      ]),
      heading3(START.meanwhileTitle, 'machado'),
      bullets(Object.values(meanwhile)),
    ),
    pair(
      paper(heading3(START.controlsTitle, 'mao-apontar'), bullets(byTouch, 'controles comandos')),
      paper(heading3(START.desktopTitle, 'andar'), bullets(Object.values(desktop), 'controles comandos teclado pc')),
    ),
    paper(
      heading3(START.routineTitle, 'relogio'),
      table(
        START.routineHead,
        ROUTINE.map((time) => [`${DAY_HOURS[time]}h`, START.routine[time]]),
      ),
      note(START.routineNote),
      bullets([START.back]),
    ),
  )
}
