/** Preview the possible draws without changing the player's actual biome. */
import { BIOMES, BIOME_TEXT, type Biome } from '@ff2/shared'
import { BIOME_FADE_MS, REDUCED_MOTION, SELECTOR, TITLE_SCALE, artFile, biomeArtId } from './constants'
import { drawText } from './bitmapText'

export function nextTab(key: string, index: number, count: number): number | undefined {
  switch (key) {
    case 'ArrowLeft':
      return (index + count - 1) % count
    case 'ArrowRight':
      return (index + 1) % count
    case 'Home':
      return 0
    case 'End':
      return count - 1
  }
}

export function fillBiomes(): void {
  const list = document.querySelector<HTMLElement>(SELECTOR.biomeList)!
  const panel = document.querySelector<HTMLElement>(SELECTOR.biomePanel)!
  const heading = panel.querySelector('h3')!
  const picture = panel.querySelector('img')!
  const motion = matchMedia(REDUCED_MOTION)
  const first: Biome = 'campo'
  const order = [first, ...BIOMES.filter((b) => b !== first)]
  const tabs = order.map((biome) => {
    const tab = document.createElement('button')
    tab.type = 'button'
    tab.id = biome
    tab.setAttribute('role', 'tab')
    tab.setAttribute('aria-controls', panel.id)
    const icon = document.createElement('span')
    icon.className = 'icon'
    icon.dataset.icone = biomeArtId(biome)
    icon.setAttribute('aria-hidden', 'true')
    tab.append(icon, BIOME_TEXT[biome].name)
    return tab
  })
  function select(biome: Biome): void {
    if (panel.getAttribute('aria-labelledby') === biome) return
    for (const tab of tabs) {
      const active = tab.id === biome
      tab.tabIndex = active ? 0 : -1
      tab.setAttribute('aria-selected', String(active))
    }
    panel.setAttribute('aria-labelledby', biome)
    const data = BIOME_TEXT[biome]
    picture.src = artFile(biomeArtId(biome))
    picture.alt = data.name
    panel.querySelector('#plus')!.textContent = data.advantage
    panel.querySelector('#minus')!.textContent = data.drawback
    panel.querySelector('#uncle')!.textContent = '“' + data.uncle + '”'
    heading.textContent = data.name
    heading.setAttribute('aria-label', data.name)
    void drawText('label', data.name, TITLE_SCALE, true).then((canvas) => {
      if (panel.getAttribute('aria-labelledby') === biome) heading.replaceChildren(canvas)
    })
    if (!motion.matches)
      picture.animate([{ opacity: 0.72 }, { opacity: 1 }], { duration: BIOME_FADE_MS, easing: 'steps(4)' })
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => select(order[i]!))
    tab.addEventListener('keydown', (event) => {
      const next = nextTab(event.key, i, tabs.length)
      if (next === undefined) return
      event.preventDefault()
      select(order[next]!)
      tabs[next]!.focus()
    })
  })
  list.replaceChildren(...tabs)
  select(first)
}
