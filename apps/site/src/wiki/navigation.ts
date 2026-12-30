import { placeIcons } from '../icons'
import { GUIDE } from './constants'
import { IN_GAME } from './inGame'
import { ANCHOR, itemId } from './itemLinks'
import { PAGE } from './texts'

/** Subjects that became part of another one: their old addresses still lead there. */
const MOVED: Readonly<Record<string, string>> = { [ANCHOR.builds]: itemId(ANCHOR.builds) }

/** Worn for a moment by the thing a link led to. */
const POINTED_OUT = 'wk-apontada'
const SEARCH_ICON = 'lupa'

/** The id of the place the address names. */
function placeAsked(): string {
  const id = location.hash.slice(1)
  return MOVED[id] ?? id
}

/** What was on the screen: how far down, under which search and at which address. */
interface Place {
  y: number
  query: string
  hash: string
  sign: Sign
}

/** What the way back to a place says: "Voltar para" over its name, beside its picture. */
interface Sign {
  label: string
  name: string
  icon: string
}

/** Keep the compact drawer attached to the sticky toolbar without forcing a page scroll. */
export function bindNavigation(sections: HTMLElement[], input: HTMLInputElement, search: (query: string) => void) {
  const links = [...document.querySelectorAll<HTMLAnchorElement>('#indice a')]
  const mobile = matchMedia(GUIDE.compact),
    menu = document.getElementById('menu')!,
    nav = document.getElementById('indice-nav')!
  const toolbar = document.querySelector<HTMLElement>('.toolbar')!
  function anchorMenu(): void {
    if (!mobile.matches || !nav.classList.contains('open')) return
    nav.style.setProperty('--menu-top', toolbar.getBoundingClientRect().bottom + 'px')
  }
  function toggle(open: boolean): void {
    open = mobile.matches && open
    menu.setAttribute('aria-expanded', String(open))
    nav.inert = mobile.matches && !open
    nav.classList.toggle('open', open)
    document.getElementById('menu-shade')!.classList.toggle('open', open)
    if (!open) return
    anchorMenu()
    const current = currentLink()
    if (!current) return
    nav.scrollTop = 0
    if (current.offsetTop + current.offsetHeight > nav.clientHeight - GUIDE.menuPadding)
      nav.scrollTop = current.offsetTop - nav.clientHeight * GUIDE.center
  }
  function currentLink() {
    return nav.querySelector<HTMLElement>('[aria-current]') ?? links.find((link) => !link.closest('[hidden]'))
  }
  function enterMenu(): void {
    toggle(true)
    currentLink()?.focus({ preventScroll: true })
  }
  menu.onclick = (e) => {
    if (!e.detail && !nav.classList.contains('open')) enterMenu()
    else toggle(!nav.classList.contains('open'))
  }
  menu.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      enterMenu()
    }
  })
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav.classList.contains('open')) {
      e.preventDefault()
      toggle(false)
      menu.focus({ preventScroll: true })
    }
  })
  function outside(e: Event): void {
    if (!(e.target instanceof Node)) return
    if (nav.classList.contains('open') && !nav.contains(e.target) && !menu.contains(e.target)) toggle(false)
  }
  document.addEventListener('pointerdown', outside)
  document.addEventListener('focusin', outside)
  window.addEventListener('resize', anchorMenu)
  window.addEventListener('scroll', anchorMenu, { passive: true })

  function compact(): void {
    input.placeholder = mobile.matches ? PAGE.searchLabel : PAGE.searchPlaceholder
    toggle(false)
  }
  mobile.addEventListener('change', compact)
  compact()

  function select(id: string): void {
    for (const section of sections) section.classList.toggle('active', section.id === id)
    for (const link of links) {
      if (link.hash === '#' + id) link.setAttribute('aria-current', 'location')
      else link.removeAttribute('aria-current')
    }
  }
  /** The subject an address is in: its own, or the one that holds the thing it names. */
  function sectionOf(id: string): HTMLElement | undefined {
    const place = document.getElementById(id)
    return place ? sections.find((section) => section.contains(place)) : undefined
  }
  function arrive(keyboard = false): void {
    toggle(false)
    const id = placeAsked()
    const section = sectionOf(id)
    const target = section?.hidden ? undefined : section
    const found = target ?? sections.find((s) => !s.hidden)
    select(found?.id ?? '')
    if (!target) return
    const place = document.getElementById(id)!
    const isThing = id.startsWith(itemId(''))
    // A filter of the subject may hide the thing: its first button shows everything.
    if (!place.offsetParent) target.querySelector<HTMLElement>('.wk-filtros .wk-botao')?.click()
    if (keyboard) {
      place.tabIndex = -1
      place.focus({ preventScroll: true })
    }
    place.scrollIntoView({
      behavior: 'instant',
      block: isThing && !(place instanceof HTMLHeadingElement) ? 'center' : 'start',
    })
    if (isThing) pointOut(place)
  }
  /** Lights up the thing a link led to, for a moment. */
  function pointOut(place: HTMLElement): void {
    document.querySelector('.' + POINTED_OUT)?.classList.remove(POINTED_OUT)
    // Reading its size starts the light again when the same thing is asked for twice.
    void place.offsetWidth
    place.classList.add(POINTED_OUT)
  }

  const back = document.getElementById('voltar')!
  /** Where the links to things were tapped, for the game's drawer: there the browser keeps no pages to go back to. */
  const tapped: Place[] = []
  /** Shows the way back, or hides it. */
  function showBack(): void {
    const from: Sign | undefined = IN_GAME ? tapped.at(-1)?.sign : history.state?.from
    back.hidden = !from
    if (!from) return
    document.getElementById('voltar-rotulo')!.textContent = from.label
    document.getElementById('voltar-nome')!.textContent = from.name
    document.getElementById('voltar-icone')!.dataset.icone = from.icon
    void placeIcons(back)
  }
  function signOfHere(): Sign {
    if (input.value) return { label: PAGE.backToSearch, name: input.value, icon: SEARCH_ICON }
    const subject = currentLink()
    return {
      label: PAGE.backTo,
      name: subject?.textContent.trim() ?? '',
      icon: subject?.querySelector<HTMLElement>('[data-icone]')?.dataset.icone ?? SEARCH_ICON,
    }
  }
  const here = (): Place => ({
    y: scrollY,
    query: input.value,
    hash: location.hash,
    sign: signOfHere(),
  })
  /** Follows a link inside the page and remembers where it was tapped. */
  function follow(hash: string, keyboard: boolean): void {
    if (hash === location.hash) {
      search('')
      arrive(keyboard)
      return
    }
    const place = here()
    if (IN_GAME) {
      tapped.push(place)
      history.replaceState(null, '', hash)
    } else {
      history.replaceState({ ...history.state, place }, '')
      history.pushState({ from: place.sign }, '', hash)
    }
    search('')
    showBack()
    arrive(keyboard)
  }
  function returnTo({ y, query }: Place): void {
    search(query)
    if (!query) select(sectionOf(placeAsked())?.id ?? sections[0]!.id)
    showBack()
    scrollTo({ top: y, behavior: 'instant' })
  }
  back.onclick = () => {
    if (!IN_GAME) {
      history.back()
      return
    }
    const place = tapped.pop()
    if (!place) return
    history.replaceState(null, '', place.hash || location.pathname)
    returnTo(place)
  }
  for (const link of links)
    link.onclick = (e) => {
      if (e.altKey || e.ctrlKey || e.shiftKey || e.metaKey) return
      e.preventDefault()
      // Inside the game Back leaves the wiki; it never walks through the subjects read.
      if (location.hash !== link.hash) history[IN_GAME ? 'replaceState' : 'pushState'](null, '', link.hash)
      tapped.length = 0
      showBack()
      arrive(e.detail === 0)
    }
  addEventListener('hashchange', () => {
    const place: Place | undefined = history.state?.place
    if (place) returnTo(place)
    else {
      showBack()
      arrive()
    }
  })
  const topLink = document.getElementById('subir')!
  function scroll(): void {
    topLink.hidden = scrollY < GUIDE.backToTop
    if (!document.body.classList.contains('buscando')) return
    const list = sections.filter((s) => !s.hidden)
    const curr = list.filter((s) => s.getBoundingClientRect().top <= GUIDE.sectionTop).pop() || list[0]
    if (curr && !curr.classList.contains('active')) select(curr.id)
  }
  topLink.onclick = (e) => {
    e.preventDefault()
    toggle(false)
    window.scrollTo({ top: 0 })
    document.getElementById('logo')!.parentElement!.focus({ preventScroll: true })
  }
  scroll()
  addEventListener('scroll', scroll, { passive: true })
  function filtered(): void {
    toggle(false)
    const id = placeAsked()
    const first = sections.find((s) => !s.hidden)
    const saved = sectionOf(id)
    select((document.body.classList.contains('buscando') ? first : (saved ?? first))?.id ?? '')
    document.getElementById('xp-rolar')!.scrollTop = 0
    const height = document.getElementById('tela')!.offsetHeight
    if (scrollY > toolbar.offsetHeight + height) scrollTo({ top: height, behavior: 'instant' })
  }
  select(sections[0]!.id)
  return { arrive, filtered, follow }
}
