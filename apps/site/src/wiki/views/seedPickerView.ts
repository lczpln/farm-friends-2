/** The seed calculator in "Culturas": the player's Nível and goal in, the best seed to plant out. */
import { CROP_ROLE, CROP_ROLE_LOOK, MINUTE_MS } from '@ff2/shared'
import { placeIcons } from '../../icons'
import { SEED_PICKER } from '../constants'
import { coinify, durationLabel, el, icon } from '../dom'
import { duration, number, reis, reisRange } from '../format'
import { itemId } from '../itemLinks'
import type { CropCard } from '../model/crops'
import { bestSeeds, type SeedGoal, type SeedWish } from '../model/seedPicker'
import { CROP_STAT, SEED_PICKER_TEXT as TEXT } from '../texts'
import { roleTag, stat } from './cropParts'
import { heading3, note, paper } from './section'
import { medal } from './timelineView'

const GOALS: readonly { value: SeedGoal; label: string }[] = [
  { value: 'reis', label: CROP_ROLE_LOOK[CROP_ROLE.reis].name },
  { value: 'xp', label: CROP_ROLE_LOOK[CROP_ROLE.xp].name },
  { value: 'balance', label: TEXT.goals.balance },
]
const TIMES: readonly { value: number | undefined; label: string }[] = [
  { value: undefined, label: TEXT.anyTime },
  ...SEED_PICKER.backInMinutes.map((minutes) => ({
    value: minutes * MINUTE_MS,
    label: duration(minutes * MINUTE_MS),
  })),
]

/** A question over its answers, one of them pressed: the first at the start. */
function choice<T>(question: string, options: readonly { value: T; label: string }[], pick: (value: T) => void) {
  const buttons = options.map(({ value, label }, place) => {
    const button = el('button', { class: 'wk-botao', type: 'button', 'aria-pressed': String(place === 0) }, label)
    button.addEventListener('click', () => {
      for (const other of buttons) other.setAttribute('aria-pressed', String(other === button))
      pick(value)
    })
    return button
  })
  return el(
    'div',
    { class: 'wk-pergunta', role: 'group', 'aria-label': question },
    el('b', {}, question),
    el('div', { class: 'wk-opcoes' }, ...buttons),
  )
}

/** The Nível, typed or stepped. A field left empty or out of range goes back to a Nível that exists. */
function levelField(level: number, pick: (level: number) => void): HTMLElement {
  const { first, last } = SEED_PICKER.levels
  const input = el('input', {
    id: 'calculadora-nivel',
    type: 'number',
    inputmode: 'numeric',
    min: String(first),
    max: String(last),
    value: String(level),
  })
  let current = level
  const set = (typed: number): void => {
    current = Math.min(last, Math.max(first, Math.round(typed)))
    pick(current)
  }
  const step = (by: number, sign: string, label: string): HTMLElement => {
    const button = el('button', { class: 'wk-botao', type: 'button', 'aria-label': label }, sign)
    button.addEventListener('click', () => {
      set(current + by)
      input.value = String(current)
    })
    return button
  }
  input.addEventListener('input', () => {
    if (input.value) set(input.valueAsNumber)
  })
  input.addEventListener('focus', () => input.select())
  input.addEventListener('change', () => (input.value = String(current)))
  return el(
    'div',
    { class: 'wk-pergunta' },
    el('label', { for: input.id }, TEXT.level),
    el('div', { class: 'wk-opcoes wk-nivel' }, step(-1, '−', TEXT.less), input, step(1, '+', TEXT.more)),
  )
}

const nameLink = (crop: CropCard): HTMLElement => el('a', { class: 'wk-coisa', href: `#${itemId(crop.id)}` }, crop.name)

function bestCard(crop: CropCard): HTMLElement {
  return el(
    'div',
    { class: 'wk-melhor' },
    el(
      'div',
      { class: 'wk-alto' },
      icon(crop.id, 'g'),
      el('div', {}, el('small', {}, TEXT.best), el('b', {}, nameLink(crop)), roleTag(crop.role)),
      medal(crop.level, CROP_STAT.level),
    ),
    el(
      'div',
      { class: 'wk-stats' },
      stat(CROP_STAT.grow, durationLabel(duration(crop.growMs))),
      stat(CROP_STAT.seed, reis(crop.seedPrice)),
      stat(CROP_STAT.xp, number(crop.xp)),
    ),
    el(
      'div',
      { class: 'wk-stats wk-stats-lucro' },
      stat(CROP_STAT.profit, reisRange(crop.profits)),
      stat(TEXT.perHour, reisRange(crop.profitsPerHour)),
    ),
  )
}

const runnerUp = (crop: CropCard): HTMLElement =>
  el(
    'li',
    {},
    icon(crop.id),
    el('b', {}, nameLink(crop)),
    el(
      'div',
      {},
      el('span', {}, reisRange(crop.profits)),
      el('span', {}, `${number(crop.xp)} XP`),
      durationLabel(duration(crop.growMs)),
    ),
  )

function answer([best, ...others]: readonly CropCard[]): HTMLElement[] {
  if (!best) return [el('p', {}, TEXT.none)]
  const next = others.slice(0, SEED_PICKER.runnersUp)
  if (next.length === 0) return [bestCard(best)]
  return [
    bestCard(best),
    el('div', { class: 'wk-outras' }, el('b', {}, TEXT.next), el('ul', {}, ...next.map(runnerUp))),
  ]
}

export function seedPicker(cards: readonly CropCard[]): HTMLElement {
  const wish: SeedWish = { level: SEED_PICKER.levels.first, goal: GOALS[0]!.value }
  const result = el('div', { class: 'wk-resposta', 'aria-live': 'polite' })
  const update = (change: Partial<SeedWish>): void => {
    Object.assign(wish, change)
    result.replaceChildren(...answer(bestSeeds(cards, wish)))
    coinify(result)
    void placeIcons(result)
  }
  update({})
  return paper(
    heading3(TEXT.title, 'broto'),
    el('p', {}, TEXT.intro),
    el(
      'div',
      { class: 'wk-calculadora' },
      el(
        'div',
        {},
        levelField(wish.level, (level) => update({ level })),
        choice(TEXT.goal, GOALS, (goal) => update({ goal })),
        choice(TEXT.back, TIMES, (backInMs) => update({ backInMs })),
      ),
      result,
    ),
    note(TEXT.note),
  )
}
