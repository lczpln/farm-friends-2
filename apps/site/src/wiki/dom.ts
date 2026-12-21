/** Tiny element builder: the wiki's views are plain functions that return DOM, with no framework. */

export type Child = Node | string | null | false | undefined
type Attributes = Readonly<Record<string, string | undefined>>

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attributes: Attributes = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag)
  for (const [name, value] of Object.entries(attributes)) if (value !== undefined) element.setAttribute(name, value)
  append(element, children)
  return element
}

export function append(parent: ParentNode, children: readonly Child[]): void {
  for (const child of children) if (child) parent.append(child)
}

/** One icon of the game's sheet; `placeIcons` gives it its picture once it is in the page. */
export function icon(id: string, modifier = ''): HTMLSpanElement {
  return el('span', { class: `icone ${modifier}`.trim(), 'data-icone': id, 'aria-hidden': 'true' })
}

/** A text node wrapped for numbers and units that must not break across lines. */
export const nowrap = (text: string): HTMLSpanElement => el('span', { class: 'sem-quebra' }, text)

const REIS_AMOUNT = /(\d[\d.]*) réis/g

/** The Reis coin icon (the game's) after every price written "N réis"; the word stays for screen readers and search. */
export function coinify(root: ParentNode): void {
  const walker = document.createTreeWalker(root as Node, NodeFilter.SHOW_TEXT)
  const texts: Text[] = []
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (REIS_AMOUNT.test((node as Text).data)) texts.push(node as Text)
    REIS_AMOUNT.lastIndex = 0
  }
  for (const text of texts) {
    const parts: Child[] = []
    let last = 0
    for (const match of text.data.matchAll(REIS_AMOUNT)) {
      parts.push(text.data.slice(last, match.index))
      parts.push(
        el(
          'span',
          { class: 'wk-preco' },
          match[1],
          icon('moeda', 'wk-moeda'),
          el('span', { class: 'wk-so-leitor' }, ' réis'),
        ),
      )
      last = match.index + match[0].length
    }
    parts.push(text.data.slice(last))
    text.replaceWith(...parts.filter((part): part is Node | string => Boolean(part)))
  }
}

export function durationLabel(value: string): HTMLSpanElement {
  return el('span', { class: 'wk-duration' }, icon('relogio'), value)
}
