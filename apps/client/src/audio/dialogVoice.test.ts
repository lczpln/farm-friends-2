import { describe, expect, it } from 'vitest'
import { DialogVoice, planSyllables } from './dialogVoice'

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
    const spoken: number[] = []
    const voice = new DialogVoice((semitones) => spoken.push(semitones))
    const line = 'Olha a terra boa que tenho aqui'
    voice.startLine(line)
    for (let shown = 1; shown <= 6; shown++) voice.reached(shown)
    const early = spoken.length
    expect(early).toBeGreaterThan(0)
    voice.reached(line.length)
    expect(spoken).toHaveLength(early)
  })
})
