/**
 * The wiki inside the game: a drawer that rises from the bottom of the screen with the site's own /wiki page in it.
 * It is HTML over the canvas (a page can only be shown by the browser); its wood, X and words are the game's art.
 */
import { atDensity, WIKI_PATH } from '@ff2/shared'

/** One deploy serves the wiki beside the game. Set VITE_WIKI_URL where the two are apart (`pnpm dev`, the e2e checks). */
export const WIKI_URL: string = import.meta.env.VITE_WIKI_URL ?? WIKI_PATH

/** Its row in the menu: the magnifier, the wiki's own search sign. */
export const WIKI_ICON = 'lupa'

/** The drawer's words (pt-BR). */
export const WIKI_TEXT = {
  title: 'Wiki',
  close: 'Fechar a wiki',
  loading: 'Abrindo a wiki...',
  failed: 'A wiki não abriu',
  retry: 'Tentar de novo',
} as const

/** Sizes in art px. */
export const WIKI_DRAWER = {
  /** Between the HUD's lowest piece and the drawer's top. */
  belowHud: atDensity(4),
  /** Wood and paper under the drawer's foot, seen only while it springs past its place. */
  under: atDensity(16),
  /** How wide it gets on a computer: the wiki's page and the wood at its sides. */
  maxWidth: 1080,
  /** How the wood picture is cut: its corners stay whole, the planks between them repeat every `tile`. */
  wood: { corner: 12, tile: { width: 288, height: 432 } },
} as const

/** Its rise, its fall and the dimmed game behind. The curve goes a little past the top and settles, as wood does. */
export const WIKI_MOTION = {
  openMs: 480,
  openEase: 'cubic-bezier(0.3, 0.8, 0.3, 1.08)',
  closeMs: 240,
  closeEase: 'cubic-bezier(0.5, 0, 0.9, 0.6)',
  settleMs: 200,
  /** Reduced motion: no travel, only a fade. */
  fadeMs: 160,
  dimAlpha: 0.5,
} as const

/** Letting go of the wood closes the drawer past this share of its height, or when it is flung down this fast. */
export const WIKI_DRAG = { closeShare: 0.22, flingPxPerMs: 0.5 } as const

/** A page that has not said it is ready by then did not open (no connection): the drawer offers to try again. */
export const WIKI_LOAD_TIMEOUT_MS = 15_000
