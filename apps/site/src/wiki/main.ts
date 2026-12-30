/** The wiki page: builds every section from @ff2/shared, paints the headings and icons, wires the search and navigation. */
import { GAME_URL, SELECTOR } from '../constants'
import { placeIcons } from '../icons'
import { sizePictures } from '../pixelScale'
import { bindNavigation } from './navigation'
import { ID, SEARCH_DELAY_MS, WIDE_FROM_PX } from './constants'
import { paintFonts, paintSubheadings } from './fonts'
import { bindInGame, tellReady } from './inGame'
import { fillPageTexts, mountPage } from './page'
import { bindSearch, type PageAnswer } from './search'
import { PAGE } from './texts'

fillPageTexts()
const sections = mountPage()
const content = document.getElementById(ID.content)!
const input = document.getElementById(ID.query) as HTMLInputElement
const clear = document.getElementById(ID.clear)!
const count = document.getElementById(ID.count)!
const box = document.getElementById(ID.search)!
const indexItems = document.querySelectorAll<HTMLElement>('[data-para]')

const navigation = bindNavigation(sections, input, searchFor)
const pageSearch = bindSearch(sections)

function countText({ shown, corrected, closest, isCut }: PageAnswer): string {
  if (shown === undefined) return ''
  if (shown === 0) return PAGE.nothing
  const found = isCut ? PAGE.best(shown) : PAGE.results(shown)
  return [corrected && PAGE.corrected(corrected), closest ? PAGE.closest : found].filter(Boolean).join(' ')
}

/** The best answers come first on the page; the navigation reads the same list. */
function arrange(order: readonly HTMLElement[]): void {
  if (order.every((section, place) => section === sections[place])) return
  sections.splice(0, sections.length, ...order)
  content.append(...sections)
}

function search(): void {
  const answer = pageSearch.apply(input.value)
  arrange(answer.order)
  box.classList.toggle('tem', input.value.length > 0)
  count.textContent = countText(answer)
  for (const item of indexItems)
    item.hidden = sections.find((section) => section.id === item.dataset.para)?.hidden ?? false
  navigation.filtered()
}

let timer = 0
input.addEventListener('input', () => {
  clearTimeout(timer)
  timer = window.setTimeout(search, SEARCH_DELAY_MS)
})
// A question longer than the box is read from its start once typed.
input.addEventListener('blur', () => (input.scrollLeft = 0))
function searchFor(query: string): void {
  if (input.value === query) return
  input.value = query
  search()
}
function clearSearch(): boolean {
  if (!input.value) return false
  searchFor('')
  return true
}
clear.addEventListener('click', () => {
  clearSearch()
  input.focus()
})
bindInGame(clearSearch)
// A link inside the page must arrive even when the search has hidden where it goes, and leave a way back.
content.addEventListener('click', (event) => {
  if (event.altKey || event.ctrlKey || event.shiftKey || event.metaKey) return
  const link = event.target instanceof Element && event.target.closest<HTMLAnchorElement>('a[href^="#"]')
  if (!link) return
  event.preventDefault()
  navigation.follow(link.hash, event.detail === 0)
})

for (const link of document.querySelectorAll<HTMLAnchorElement>(SELECTOR.playLink)) link.href = GAME_URL

let wasWide = innerWidth >= WIDE_FROM_PX
addEventListener('resize', () => {
  sizePictures()
  const wide = innerWidth >= WIDE_FROM_PX
  if (wide !== wasWide) void paintFonts()
  wasWide = wide
})

sizePictures()
void Promise.all([placeIcons(), paintFonts(), paintSubheadings()]).then(() => {
  document.body.classList.add('ready')
  tellReady()
  requestAnimationFrame(() => navigation.arrive())
})
