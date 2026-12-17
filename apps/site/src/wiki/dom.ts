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
