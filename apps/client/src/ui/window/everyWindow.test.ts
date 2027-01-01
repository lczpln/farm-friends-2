import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const SOURCE = fileURLToPath(new URL('../..', import.meta.url))
const files = readdirSync(SOURCE, { recursive: true, encoding: 'utf8' })
  .map((path) => path.replaceAll('\\', '/'))
  .filter((path) => path.endsWith('.ts') && !path.endsWith('.test.ts'))
  .map((path) => ({ path, text: readFileSync(SOURCE + path, 'utf8') }))

/** Frames that windows are drawn in: whoever makes one is a window too. */
const FRAMES = ['WoodSheet', 'BagSheet']
/** A question asked as it is made. */
const ASKED_AT_ONCE = /new AskPaper\([^)]*\)\.ask\(/

/** Covers that are no window: nothing on them is read, chosen or closed. */
const COVERS = [
  // While a piece is placed, every tap and drag is the piece's.
  'edit/MoveView.ts',
  // A tap hurries the garden's show.
  'farm/GardenGate.ts',
  // A swipe on the list ends on no other control.
  'ui/friends/FriendsSheet.ts',
  // The new Nível's show: a tap hurries it.
  'ui/levelUp/LevelUpCelebration.ts',
  'ui/window/Backdrop.ts',
]

/** Every class that is a window: by its base, by a window it extends, or by the frame it is drawn in. */
function windowClasses(): string[] {
  const found = new Set(['GameWindow'])
  let before = 0
  while (found.size > before) {
    before = found.size
    for (const { text } of files)
      for (const [, name, base] of text.matchAll(/class (\w+)(?:<[^>]*>)? extends (\w+)/g))
        if (name && base && found.has(base)) found.add(name)
  }
  for (const { text } of files)
    if (FRAMES.some((frame) => text.includes(`new ${frame}(`)) && !/new OnFirstOpen\([^;]*new BagSheet\(/s.test(text))
      for (const [, name] of text.matchAll(/export class (\w+)/g)) if (name) found.add(name)
  return [...found].filter((name) => name !== 'GameWindow' && !FRAMES.includes(name))
}

/** Whether what stands at `at` is inside the parentheses of a `new OnFirstOpen(`. */
function isMadeOnOpen(text: string, at: number): boolean {
  let depth = 0
  for (let i = at; i >= 0; i--) {
    if (text[i] === ')') depth++
    else if (text[i] === '(' && depth > 0) depth--
    else if (text[i] === '(' && /new OnFirstOpen(<\w+>)?$/.test(text.slice(0, i))) return true
  }
  return false
}

/**
 * Every window of the game has one base (Lucas 2026-12-31): the dim, the taps, Esc and the screen's size are its rules, and it
 * is made as the player opens it. Made by hand, one of them is forgotten.
 */
describe('every window', () => {
  it('is made the first time it is opened, never with the map', () => {
    const windows = windowClasses()
    expect(windows).toEqual(expect.arrayContaining(['GameMenu', 'LetterSheet', 'ForestRankingSheet', 'UnfriendPaper']))
    const early = files.flatMap(({ path, text }) =>
      [...text.matchAll(/new (\w+)\(/g)]
        .filter(([, name]) => name && windows.includes(name))
        .filter(({ index }) => !isMadeOnOpen(text, index) && !ASKED_AT_ONCE.test(text.slice(index)))
        .map(([, name]) => `${path}: ${name}`),
    )
    expect(early).toEqual([])
  })

  it('takes its dim from the base: nothing else covers the screen and takes the taps', () => {
    const covers = files
      .filter(({ text }) => /width, height \} = .*\bscale\b|\bscale\.width\b/.test(text))
      .filter(({ text }) =>
        [...text.matchAll(/\.(?:rectangle|zone)\(0, 0, ([^;]*?)\.setInteractive\(/g)].some(
          ([, size]) => size && /^(?:1, 1[,)]|(?:scene\.scale\.)?width, (?:scene\.scale\.)?height[,)])/.test(size),
        ),
      )
      .map(({ path }) => path)
    expect(covers.sort()).toEqual(COVERS)
  })

  it('leaves Esc to the windows of the scene', () => {
    expect(files.filter(({ text }) => text.includes('keydown-ESC')).map(({ path }) => path)).toEqual([
      'ui/window/Windows.ts',
    ])
  })
})
