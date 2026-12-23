import { GUIDE, SECTION } from './constants'
import { IN_GAME } from './inGame'
import { PAGE } from './texts'

/** Keep the compact drawer attached to the sticky toolbar without forcing a page scroll. */
export function bindNavigation(sections: HTMLElement[], input: HTMLInputElement) {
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
  function arrive(keyboard = false): void {
    toggle(false)
    const id = location.hash.slice(1)
    const target = sections.find((s) => s.id === (id === 'xp-tabela' ? SECTION.xp : id) && !s.hidden)
    const found = target ?? sections.find((s) => !s.hidden)
    select(found?.id ?? '')
    if (!target) return
    const heading = id === 'xp-tabela' ? document.getElementById(id)! : target
    if (keyboard) {
      heading.tabIndex = -1
      heading.focus({ preventScroll: true })
    }
    heading.scrollIntoView({ behavior: 'instant', block: 'start' })
  }
  for (const link of links)
    link.onclick = (e) => {
      if (e.altKey || e.ctrlKey || e.shiftKey || e.metaKey) return
      e.preventDefault()
      // Inside the game Back leaves the wiki; it never walks through the subjects read.
      if (location.hash !== link.hash) history[IN_GAME ? 'replaceState' : 'pushState'](null, '', link.hash)
      arrive(e.detail === 0)
    }
  addEventListener('hashchange', () => arrive())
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
    const id = location.hash.slice(1)
    const first = sections.find((s) => !s.hidden)
    const saved = sections.find((s) => s.id === (id === 'xp-tabela' ? SECTION.xp : id))
    select((document.body.classList.contains('buscando') ? first : (saved ?? first))?.id ?? '')
    document.getElementById('xp-rolar')!.scrollTop = 0
    const height = document.getElementById('tela')!.offsetHeight
    if (scrollY > toolbar.offsetHeight + height) scrollTo({ top: height, behavior: 'instant' })
  }
  select(sections[0]!.id)
  return { arrive, filtered }
}
