/** The wiki page: builds every section from @ff2/shared, paints the headings and icons, wires the search and navigation. */
import { GAME_URL, SELECTOR } from '../constants'
import { placeIcons } from '../icons'
import { sizePictures } from '../pixelScale'
import { bindNavigation } from './navigation'
import { ID, SEARCH_DELAY_MS, WIDE_FROM_PX } from './constants'
import { paintFonts, paintSubheadings } from './fonts'
import { bindInGame, tellReady } from './inGame'
import { fillPageTexts, mountPage } from './page'
import { applySearch } from './search'
import { PAGE } from './texts'

fillPageTexts()
const sections = mountPage()
const content = document.getElementById(ID.content)!
const input = document.getElementById(ID.query) as HTMLInputElement
const clear = document.getElementById(ID.clear)!
const count = document.getElementById(ID.count)!
const box = document.getElementById(ID.search)!
const indexItems = document.querySelectorAll<HTMLElement>('[data-para]')

const navigation = bindNavigation(sections, input)
function search(): void {
  const { shown } = applySearch(content, input.value)
  box.classList.toggle('tem', input.value.length > 0)
  count.textContent = shown === undefined ? '' : shown === 0 ? PAGE.nothing : PAGE.results(shown)
  for (const item of indexItems)
    item.hidden = sections.find((section) => section.id === item.dataset.para)?.hidden ?? false
  navigation.filtered()
}

let timer = 0
input.addEventListener('input', () => {
  clearTimeout(timer)
  timer = window.setTimeout(search, SEARCH_DELAY_MS)
})
function clearSearch(): boolean {
  if (!input.value) return false
  input.value = ''
  search()
  return true
}
clear.addEventListener('click', () => {
  clearSearch()
  input.focus()
})
bindInGame(clearSearch)
// A link from one subject to another must arrive even when the search has hidden where it goes.
content.addEventListener('click', (event) => {
  if (event.target instanceof Element && event.target.closest('a[href^="#"]')) clearSearch()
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
