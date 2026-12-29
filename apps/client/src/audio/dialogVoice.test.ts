import { GUILHERME_LINES, STABLE_LINES } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { SOUND, SPEECH_SOUNDS } from '../constants/audio'
import { DialogVoice, planSyllables } from './dialogVoice'
import { spokenSounds, TypingPace } from './speechSounds'

const steady = () => 0.5

describe('planSyllables', () => {
  it('puts syllables on letters only, in order, about one every 2.5 letters of a word', () => {
    const line = 'Bom dia, sobrinho! Chegou?'
    const plan = planSyllables(line, steady)
    expect(plan.every((s) => /\p{L}/u.test(line[s.letter]!))).toBe(true)
    expect(plan.map((s) => s.letter)).toEqual([...plan.map((s) => s.letter)].sort((a, b) => a - b))
    // Bom 1, dia 1, sobrinho 3, Chegou 2
    expect(plan).toHaveLength(7)
  })

  it('raises the last word of a question and lowers the last word of a statement', () => {
    const asked = planSyllables('Tudo bem contigo?', steady).slice(-3)
    expect(asked[2]!.semitones).toBeGreaterThan(asked[0]!.semitones)
    const told = planSyllables('Tudo bem contigo.', steady).slice(-3)
    expect(told[2]!.semitones).toBeLessThan(told[0]!.semitones)
  })

  it('says nothing for a line without letters', () => {
    expect(planSyllables('... !?', steady)).toEqual([])
  })
})

describe('DialogVoice', () => {
  it('speaks each syllable as its letter appears, and stays quiet when the line is skipped to its end', () => {
    const spoken: string[] = []
    const voice = new DialogVoice({ id: 'fala', semitones: 0 }, (id) => spoken.push(id))
    const line = 'Olha a terra boa que tenho aqui'
    voice.startLine(line)
    for (let shown = 1; shown <= 6; shown++) voice.reached(shown)
    const early = spoken.length
    expect(early).toBeGreaterThan(0)
    voice.reached(line.length)
    expect(spoken).toHaveLength(early)
  })
})

describe('words with a sound of their own', () => {
  const NEIGH = SPEECH_SOUNDS.find(({ id }) => id === SOUND.neigh)!

  it('finds every neigh Guilherme writes, and no common word', () => {
    const lines = [...GUILHERME_LINES, STABLE_LINES.called]
    const neighing = lines.filter((line) => /rrr/iu.test(line))
    expect(neighing).toHaveLength(3)
    for (const line of lines) {
      expect(spokenSounds(line).map(({ sound }) => sound.id)).toEqual(neighing.includes(line) ? [SOUND.neigh] : [])
    }
  })

  it('finds the sneeze whatever its case and punctuation', () => {
    const line = 'Chá de limão... E a Patricia: atchim! Ela não para de espirrar.'
    expect(spokenSounds(line).map(({ start, sound }) => [start, sound.id])).toEqual([
      [line.indexOf('atchim'), SOUND.sneeze],
    ])
  })

  it('plays the sound once, softly, in place of the babble of that word', () => {
    const heard: { id: string; gain?: number }[] = []
    const voice = new DialogVoice({ id: 'fala', semitones: 0 }, (id, _, gain) => heard.push({ id, gain }))
    const line = 'Iiirrrí! Desculpa'
    voice.startLine(line)
    for (let shown = 1; shown <= 'Iiirrrí!'.length; shown++) voice.reached(shown)
    expect(heard).toEqual([{ id: SOUND.neigh, gain: NEIGH.gain }])
    for (let shown = 9; shown <= line.length; shown++) voice.reached(shown)
    expect(heard.slice(1).every(({ id }) => id === 'fala')).toBe(true)
    expect(heard.length).toBeGreaterThan(1)
  })

  it('types the word for as long as it sounds and the rest at an even pace', () => {
    const charMs = 20
    const pace = new TypingPace('Oi Iiirrrí! Ó', charMs)
    expect(pace.shownAt(charMs * 3)).toBe(3)
    const starts = charMs * 4
    expect(pace.shownAt(starts)).toBe(4)
    expect(pace.shownAt(starts + NEIGH.ms)).toBe('Oi Iiirrrí!'.length)
    expect(pace.durationMs).toBe(starts + NEIGH.ms + charMs * 2)
    expect(pace.shownAt(Infinity)).toBe('Oi Iiirrrí! Ó'.length)
  })
})
