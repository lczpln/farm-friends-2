import { describe, expect, it } from 'vitest'
import { continueMarkLayout, splitIntoPages } from './dialogPages'

/** A box that holds at most `size` characters. */
const holds = (size: number) => (text: string) => text.length <= size

describe('splitIntoPages', () => {
  it('keeps a line that fits on one page', () => {
    expect(splitIntoPages('Ô, sobrinho! Que bom.', holds(30))).toEqual(['Ô, sobrinho! Que bom.'])
  })

  it('starts a new page at a sentence rather than leaving a stray word behind', () => {
    const line = 'Tô ficando velho pra lida. Vou morar na vila e reparti a terra.'
    expect(splitIntoPages(line, holds(40))).toEqual([
      'Tô ficando velho pra lida.',
      'Vou morar na vila e reparti a terra.',
    ])
  })

  it('breaks a sentence too long for one page between words, every page fitting', () => {
    const line = 'Vou morar na vila e reparti a terra entre os sobrinhos.'
    const pages = splitIntoPages(line, holds(20))
    expect(pages).toEqual(['Vou morar na vila e', 'reparti a terra', 'entre os sobrinhos.'])
    expect(pages.join(' ')).toBe(line)
  })

  it('gives a word longer than the box a page of its own', () => {
    expect(splitIntoPages('a enormíssimo b', holds(5))).toEqual(['a', 'enormíssimo', 'b'])
  })
})

it.each([10, 12, 16])('keeps a %i px continuation mark clear of a full final line and inside the paper', (width) => {
  const paperWidth = 312
  const padding = 14
  const { x, scale } = continueMarkLayout(paperWidth, padding, width)
  expect(x - width * scale).toBeGreaterThan(paperWidth / 2 - padding)
  expect(x).toBeLessThan(paperWidth / 2)
  expect(scale).toBeGreaterThan(0)
  expect(scale).toBeLessThanOrEqual(1)
})
