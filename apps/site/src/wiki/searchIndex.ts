/**
 * The smart search, with no page in it: it takes what each entry of the wiki says and a question typed any way ("como
 * ganho dinheiro?", "cenora", "galinhas") and scores the entries that answer it. Words that say nothing are dropped,
 * plurals and verb forms meet, known synonyms help and a typing mistake is corrected against the wiki's own words.
 */
import {
  ACTION_BONUS,
  ANSWER_BONUS,
  ASK_BONUS,
  ASK_SHARE,
  CLOSE_ENOUGH,
  LATE_WORD_LOSS,
  MATCH_WEIGHT,
  NAME_BONUS,
  OTHER_QUESTION_SHARE,
  PRICE_BONUS,
  COLUMN_SHARE,
  MISSING_WORD_LOSS,
  MISSING_WORD_LOSS_ASKED,
  QUESTION_ANSWERS,
  SEARCH_MIN_CHARS,
  SENTENCE_BONUS,
  SHORTEST_ROOT,
  SWAPPED_LETTERS,
  TITLE_SHARE,
  TYPOS,
  WORTH_ANSWERING,
  WORTH_SHOWING,
} from './constants'
import { answeredKinds, asksForAll, inFull, questionKinds, type QuestionKind } from './searchQuestion'
import { COUNT_WORDS, IGNORED_PAIRS, IGNORED_WORDS, ONE_THING, PRICE_WORDS, SAME_WORD, SYNONYMS } from './searchWords'

/** Words that make one thing with the number after them: "nível 22" is not a price of 22 réis, nor "andar 20" 20%. */
const NUMBERED: ReadonlySet<string> = new Set(['nivel', 'andar'])
/** And with the number before it: "3 estrelas" is not what comes in 3 units. */
const STARS = /^estrelas?$/
const DIGITS = /^\d+$/
const REIS = 'reis'
const WORD = /[\p{L}\d]+(?:,\d+)?/gu
const THOUSANDS = /(\d)\.(?=\d\d\d)/g

/** Lower case without accents or extra spaces: "Traíra" and "traira" meet. */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

export const wordsOf = (text: string): string[] => normalize(text).replace(THOUSANDS, '$1').match(WORD) ?? []

/** Plural endings and what the singular has in their place, longest first. */
const PLURALS: readonly (readonly [RegExp, string])[] = [
  [/(?:oes|aes|aos)$/, 'ao'],
  [/ais$/, 'al'],
  [/eis$/, 'el'],
  [/ois$/, 'ol'],
  [/ns$/, 'm'],
  [/([rz])es$/, '$1'],
  [/s$/, ''],
]
/** Verb and gender endings, longest first. */
const ENDINGS = 'ando endo indo aram eram iram ada ado ida ido ou eu iu ar er ir am em ei a e o'.split(' ')

/** What is left of a word without its plural and verb endings: "galinhas" and "galinha", "roubar" and "roubo". */
export function rootOf(word: string): string {
  if (word.length <= SHORTEST_ROOT) return word
  const plural = PLURALS.find(([ending]) => ending.test(word))
  const single = plural ? word.replace(plural[0], plural[1]) : word
  const ending = ENDINGS.find((end) => single.endsWith(end) && single.length - end.length >= SHORTEST_ROOT)
  return ending ? single.slice(0, -ending.length) : single
}

/** How a word sounds, for the spellings people mix up: "xuva" and "chuva", "caxote" and "caixote". */
const soundOf = (word: string): string =>
  word
    .replace(/ch/g, 'x')
    .replace(/ss|c(?=[ei])|z/g, 's')
    .replace(/qu(?=[ei])/g, 'k')
    .replace(/c/g, 'k')
    .replace(/g(?=[ei])/g, 'j')
    .replace(/^h/, '')
    .replace(/ei/g, 'e')
    .replace(/ou/g, 'o')
    .replace(/ai(?=x)/g, 'a')
    .replace(/(.)\1/g, '$1')

/** Letters to add, drop, change or swap to turn one word into the other. */
export function typingDistance(a: string, b: string): number {
  const rows = Array.from({ length: a.length + 1 }, (_, row) =>
    Array.from({ length: b.length + 1 }, (_, column) => (row === 0 ? column : column === 0 ? row : 0)),
  )
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1]
      let best = Math.min(rows[i - 1]![j]! + 1, rows[i]![j - 1]! + 1, rows[i - 1]![j - 1]! + (same ? 0 : 1))
      const swapped = i > 1 && j > 1 && a[i - 1] === b[j - SWAPPED_LETTERS] && a[i - SWAPPED_LETTERS] === b[j - 1]
      if (swapped) best = Math.min(best, rows[i - SWAPPED_LETTERS]![j - SWAPPED_LETTERS]! + 1)
      rows[i]![j] = best
    }
  }
  return rows[a.length]![b.length]!
}

export interface SearchEntry {
  /** What the entry itself says. */
  text: string
  /** The titles it is under. */
  title: string
  /** What the entry is about, when it says so: a row's first cell, a card's or a chip's name. */
  name?: string
  /** The names of its figures: its table's columns, the stars over its prices. */
  columns?: string
  /** A line or a paragraph that explains something, not a table's row, a card or a chip. */
  isSentence?: boolean
  /** Questions it is known to answer (searchAsks.ts). */
  asks?: readonly string[]
}

/** A question an entry answers, ready to compare. */
interface KnownAsk {
  words: readonly string[]
  kinds: readonly QuestionKind[]
}

interface IndexedEntry {
  /** Each word and how far into the text it first shows up, from 0 to 1. */
  text: ReadonlyMap<string, number>
  title: ReadonlySet<string>
  name: readonly string[]
  columns: ReadonlySet<string>
  /** "nivel 22", "andar 20", "3 estrelas". */
  numbered: ReadonlySet<string>
  numberedColumns: ReadonlySet<string>
  isSentence: boolean
  /** The kinds of question it has an answer to. */
  answers: ReadonlySet<QuestionKind>
  /** The game's buttons it tells to press: "plantar" of "escolha Plantar". */
  actions: ReadonlySet<string>
  asks: readonly KnownAsk[]
}

export interface SearchIndex {
  entries: IndexedEntry[]
  /** Every word of the wiki and how many entries have it. */
  vocabulary: Map<string, number>
  /** The words as they are written, accents and all, to show a correction. */
  written: Map<string, string>
}

/** The word at `place` with the next one, when they are a thing and its number: "nivel 22", "3 estrelas". */
function numberedAt(words: readonly string[], place: number): string | undefined {
  const [first, second] = [words[place] ?? '', words[place + 1] ?? '']
  if (NUMBERED.has(first) && DIGITS.test(second)) return `${first} ${second}`
  const count = COUNT_WORDS[first] ?? first
  return STARS.test(second) && DIGITS.test(count) ? `${count} estrelas` : undefined
}

const numberedOf = (words: readonly string[]): Set<string> =>
  new Set(words.flatMap((_, place) => numberedAt(words, place) ?? []))

/** A button of the game, written with a capital inside a sentence. */
const ACTION = /(?:escolha|escolher|toque em|usando|clique em) (\p{Lu}\p{L}+(?: \p{Ll}+)?)/gu

const usefulWords = (words: readonly string[]): string[] => words.filter((word) => !IGNORED_WORDS.has(word))

function placesOf(words: readonly string[]): Map<string, number> {
  const places = new Map<string, number>()
  words.forEach((word, place) => {
    if (!places.has(word)) places.set(word, place / words.length)
  })
  return places
}

export function buildIndex(entries: readonly SearchEntry[]): SearchIndex {
  const vocabulary = new Map<string, number>()
  const written = new Map<string, string>()
  const indexed = entries.map(({ text, title, name = '', columns = '', isSentence = false, asks = [] }) => {
    const words = wordsOf(text)
    const columnWords = wordsOf(columns)
    const entry = {
      text: placesOf(words),
      title: new Set(wordsOf(title)),
      name: usefulWords(wordsOf(name)),
      columns: new Set(columnWords),
      numbered: numberedOf(words),
      numberedColumns: numberedOf(columnWords),
      isSentence,
      answers: answeredKinds(normalize(text)),
      asks: asks.map((ask) => ({ words: askedWords(ask), kinds: questionKinds(inFull(normalize(ask))) })),
      actions: new Set([...text.matchAll(ACTION)].flatMap(([, action]) => wordsOf(action!))),
    }
    for (const word of new Set([...entry.text.keys(), ...entry.title, ...entry.asks.flatMap(({ words }) => words)]))
      vocabulary.set(word, (vocabulary.get(word) ?? 0) + 1)
    for (const word of `${text} ${title} ${asks.join(' ')}`.toLowerCase().match(/[\p{L}]+/gu) ?? []) {
      const plain = normalize(word)
      if (!written.has(plain)) written.set(plain, word)
    }
    return entry
  })
  return { entries: indexed, vocabulary, written }
}

/** One thing the search asks for: the wiki's words that answer it and how well, or a numbered one ("3 estrelas"). */
interface Term {
  typed: string
  numbered?: string
  matches: Map<string, number>
}

/** Whether two words are forms of one: short ones must be equal, or "mina" would find every "min". */
function sameForm(a: string, b: string): boolean {
  return a === b || (a.length > SHORTEST_ROOT && b.length > SHORTEST_ROOT && rootOf(a) === rootOf(b))
}

/** "prata" and "prato" have one root but are two things: a word the wiki has is not taken for its other gender. */
const isOtherWord = (a: string, b: string): boolean =>
  a !== b && a.length === b.length && /[ao]$/.test(a) && /[ao]$/.test(b) && a.slice(0, -1) === b.slice(0, -1)

/** "planto", "pesco", "vendo": what one does, asked in the first person, is the wiki's "plantar", "pescar", "vender". */
const INFINITIVES = ['ar', 'er', 'ir']
function infinitiveOf(word: string, index: SearchIndex): string | undefined {
  if (!word.endsWith('o') || word.length <= SHORTEST_ROOT) return undefined
  return INFINITIVES.map((ending) => word.slice(0, -1) + ending).find((verb) => index.vocabulary.has(verb))
}

function matchesFor(word: string, index: SearchIndex): Map<string, number> {
  const verb = infinitiveOf(word, index)
  const found = new Map<string, number>()
  const isNumber = /^\d/.test(word)
  const isKnown = index.vocabulary.has(word)
  for (const known of index.vocabulary.keys()) {
    if (known === word || known === verb) found.set(known, MATCH_WEIGHT.exact)
    else if (isNumber || IGNORED_WORDS.has(known)) continue
    else if (sameForm(known, word) && !(isKnown && isOtherWord(known, word))) found.set(known, MATCH_WEIGHT.form)
    else if (known.startsWith(word)) found.set(known, MATCH_WEIGHT.prefix)
  }
  const meanings = SYNONYMS[word] ?? SYNONYMS[Object.keys(SYNONYMS).find((key) => sameForm(key, word)) ?? ''] ?? []
  // An ignored word counts only when it is the synonym itself: "quem" for "npc", never "como" for "comer".
  const means = (meaning: string, known: string): boolean =>
    IGNORED_WORDS.has(known) ? meaning === known : sameForm(meaning, known)
  for (const known of index.vocabulary.keys()) {
    if (!found.has(known) && meanings.some((meaning) => means(meaning, known))) found.set(known, MATCH_WEIGHT.synonym)
  }
  return found
}

/** The wiki's word closest to one it does not have, if the mistake is small. */
function corrected(word: string, index: SearchIndex): string | undefined {
  const allowed = TYPOS.find(({ from }) => word.length >= from)?.allowed
  if (!allowed || /\d/.test(word)) return undefined
  const sound = soundOf(word)
  let best: { known: string; distance: number; uses: number } | undefined
  const candidates = new Set([...index.vocabulary.keys(), ...Object.keys(SYNONYMS)])
  for (const known of candidates) {
    if (known.length <= SHORTEST_ROOT || Math.abs(known.length - word.length) > allowed + 1) continue
    // Nobody misses the first sound of a word: "velha" is no mistake for "telha".
    if (soundOf(known)[0] !== sound[0]) continue
    const soundsAlike = soundOf(known) === sound
    const distance = soundsAlike ? 0 : typingDistance(word, known)
    if (distance > allowed) continue
    const uses = index.vocabulary.get(known) ?? 0
    if (!best || distance < best.distance || (distance === best.distance && uses > best.uses)) {
      best = { known, distance, uses }
    }
  }
  return best?.known
}

export interface SearchAnswer {
  /** Entry number to score; an entry that is not here does not answer the search. */
  scores: Map<number, number>
  /** The search as understood, when a typing mistake was corrected. */
  corrected?: string
  /** Asked as a question, not just the name of a thing. */
  isQuestion: boolean
  /** More entries answer than the ones to show. */
  isCut: boolean
  /** No entry has everything that was asked: these are the closest ones. */
  closest: boolean
}

/** The words of a search that say something. If none does ("como fazer"), all of them count. */
export function askedWords(query: string): string[] {
  if (normalize(query).length < SEARCH_MIN_CHARS) return []
  const words = wordsOf(inFull(normalize(query))).map((word) => SAME_WORD[word] ?? word)
  const saying = words.filter(
    (word, place) =>
      !IGNORED_PAIRS.has(`${words[place - 1]} ${word}`) && !IGNORED_PAIRS.has(`${word} ${words[place + 1]}`),
  )
  const useful = usefulWords(saying).flatMap((word, place, all) => {
    if (ONE_THING[`${all[place - 1]} ${word}`]) return []
    return ONE_THING[`${word} ${all[place + 1]}`]?.split(' ') ?? word
  })
  return useful.length > 0 ? useful : words
}

function termsOf(words: readonly string[], index: SearchIndex): { terms: Term[]; fixed: boolean } {
  let fixed = false
  const terms: Term[] = []
  words.forEach((word, place) => {
    if (numberedAt(words, place - 1)) return
    const numbered = numberedAt(words, place)
    if (numbered) {
      terms.push({ typed: numbered, numbered, matches: new Map() })
      return
    }
    const matches = matchesFor(word, index)
    const right = matches.size === 0 ? corrected(word, index) : undefined
    if (right) fixed = true
    terms.push({ typed: right ?? word, matches: right ? matchesFor(right, index) : matches })
  })
  return { terms, fixed }
}

/** How well a word asked fits the closest one of a known question, from 0 to 1. */
const shareOf = (term: Term, { words }: KnownAsk): number =>
  Math.max(0, ...words.map((word) => term.matches.get(word) ?? 0)) / MATCH_WEIGHT.exact

function scoreOf(term: Term, entry: IndexedEntry): number {
  if (term.numbered !== undefined) {
    if (entry.numbered.has(term.numbered)) return MATCH_WEIGHT.exact
    return entry.numberedColumns.has(term.numbered) ? MATCH_WEIGHT.exact * COLUMN_SHARE : 0
  }
  let best = Math.max(0, ...entry.asks.map((ask) => shareOf(term, ask) * MATCH_WEIGHT.exact * ASK_SHARE))
  for (const [word, weight] of term.matches) {
    const place = entry.text.get(word)
    if (place !== undefined) best = Math.max(best, weight * (1 - LATE_WORD_LOSS * place))
    if (weight * TITLE_SHARE > best && entry.title.has(word)) best = weight * TITLE_SHARE
    if (weight * COLUMN_SHARE > best && entry.columns.has(word)) best = weight * COLUMN_SHARE
  }
  return best
}

/** How close what was asked is to the closest question the entry answers, from 0 to 1: the same words, no more and no less. */
function askShare(
  terms: readonly Term[],
  rarity: readonly number[],
  kinds: readonly QuestionKind[],
  asks: readonly KnownAsk[],
): number {
  const allRarity = rarity.reduce((sum, value) => sum + value, 0)
  const shares = asks.map((ask) => {
    const asked = terms.reduce((sum, term, place) => sum + shareOf(term, ask) * rarity[place]!, 0) / allRarity
    const known =
      ask.words.reduce((sum, word) => sum + Math.max(...terms.map(({ matches }) => matches.get(word) ?? 0)), 0) /
      (ask.words.length * MATCH_WEIGHT.exact)
    return asked * known * (ask.kinds.some((kind) => kinds.includes(kind)) ? 1 : OTHER_QUESTION_SHARE)
  })
  return Math.max(0, ...shares)
}

/** How much of the entry's name was asked for, from 0 to 1: all of "Tomate", half of "Tomate seco". */
function nameShare(terms: readonly Term[], entry: IndexedEntry): number {
  if (entry.name.length === 0) return 0
  // A synonym counts for less: "casa do cachorro" is the row "Casinha do cachorro", but "Casinha" itself fits better.
  const asked = entry.name.map((word) => Math.max(...terms.map((term) => term.matches.get(word) ?? 0)))
  return asked.reduce((sum, weight) => sum + weight / MATCH_WEIGHT.exact, 0) / entry.name.length
}

/** The word itself or another form of it, not one that means the same. */
const isSame = (weight = 0): boolean => weight >= MATCH_WEIGHT.form

/** Questions a sentence answers better than the figures of a row. */
const SAID_IN_SENTENCES: ReadonlySet<QuestionKind> = new Set<QuestionKind>(['how', 'where', 'why', 'about', 'told'])

export function searchIndex(index: SearchIndex, query: string): SearchAnswer {
  const { terms, fixed } = termsOf(askedWords(query), index)
  const written = terms.map((term) => index.written.get(term.typed) ?? term.typed).join(' ')
  const found = index.entries.map((entry) => terms.map((term) => scoreOf(term, entry)))
  // A word few entries have says more about the search than one that is everywhere; one that none has says nothing.
  const rarity = terms.map((_, term) => {
    const uses = found.filter((scores) => scores[term]! > 0).length
    return uses === 0 ? 0 : 1 + Math.log(index.entries.length / uses)
  })
  const allRarity = rarity.reduce((sum, value) => sum + value, 0)
  const question = inFull(normalize(query))
  const kinds = questionKinds(question)
  const asksHow = kinds.includes('how')
  // "Como ganho dinheiro" wants a way, not a price.
  const asksPrice = !asksHow && wordsOf(query).some((word) => PRICE_WORDS.has(word))
  const wantsAll = asksForAll(question)
  const isQuestion = kinds.length > 0
  const wantsSentence = kinds.some((kind) => SAID_IN_SENTENCES.has(kind)) && !asksPrice
  /** How well the entry suits the question, whatever its words. */
  const suits = (entry: IndexedEntry): number =>
    (asksPrice && entry.text.has(REIS) ? PRICE_BONUS : 1) *
    (kinds.some((kind) => entry.answers.has(kind)) ? ANSWER_BONUS : 1) *
    (wantsSentence && entry.isSentence ? SENTENCE_BONUS : 1) *
    ((asksHow || kinds.includes('told')) &&
    terms.some(({ matches }) => [...entry.actions].some((action) => isSame(matches.get(action))))
      ? ACTION_BONUS
      : 1)

  const answers = index.entries.flatMap((entry, number) => {
    const scores = found[number]!
    const total = scores.reduce((sum, score, term) => sum + score * rarity[term]!, 0)
    if (total === 0) return []
    const answered = scores.reduce((sum, score, term) => sum + (score > 0 ? rarity[term]! : 0), 0) / allRarity
    const asked = 1 + ASK_BONUS * askShare(terms, rarity, kinds, entry.asks)
    const fit =
      total *
      answered ** (isQuestion ? MISSING_WORD_LOSS_ASKED : MISSING_WORD_LOSS) *
      suits(entry) *
      (isQuestion && !wantsAll ? asked : 1)
    // The name decides who comes first, never who shows: "barra de prata" is also what the forge asks for.
    const value =
      fit *
      (1 + (asksHow ? 0 : NAME_BONUS) * nameShare(terms, entry)) *
      (isQuestion && !wantsAll ? 1 : terms.length > 1 ? asked : 1)
    return [{ number, fit, value, answered }]
  })
  const best = answers.reduce((most, { fit }) => Math.max(most, fit), 0)
  const worth = isQuestion && !wantsAll ? WORTH_ANSWERING : WORTH_SHOWING
  const worthy = answers.filter(({ fit }) => fit >= best * worth).sort((a, b) => b.value - a.value)
  const shown = isQuestion && !wantsAll ? worthy.slice(0, QUESTION_ANSWERS) : worthy
  const enough = isQuestion ? CLOSE_ENOUGH : 1
  const known = rarity.filter((value) => value > 0).length / terms.length
  return {
    scores: new Map(shown.map(({ number, value }) => [number, value])),
    corrected: fixed ? written : undefined,
    isQuestion,
    isCut: shown.length < worthy.length,
    closest: shown.length > 0 && !shown.some(({ answered }) => answered * known >= enough),
  }
}
