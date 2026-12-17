# UI architecture: Phaser only, simple state, small components

Decided (Lucas, 2026-12-06): the game's interface stays in Phaser, with no web framework (no Preact/React overlay).
This page is the rule set that keeps it easy to grow and maintain. Every thread that adds UI follows it.

## Why no framework

- The whole game is pixel art on one canvas: one atlas, one font, one zoom. HTML menus would need their own pixel
  scaling, fonts and nine-slice, and would have to stay in step with the canvas (and the 2x density move).
- Low-end phones: no DOM layout or second render loop over the game.
- What a framework would give us (redraw when data changes, reusable widgets) is covered by the three pieces below,
  which are a few dozen lines each.

## The three pieces

### 1. State: one store, watched by value

- `state/PlayerStore` holds the player doc (the prediction of the server's doc; the server's answers are applied to
  the same doc; nothing is saved in the browser). Rules in `@ff2/shared` change the doc, then the caller calls `store.changed()`.
- A widget never polls and never reaches into another widget. It watches the value it shows:
  `store.watch((doc) => doc.wallet.reis, (reis, before) => ...)`. The callback runs only when that value changes
  (compared with `===`, so pick a number, string or an object the rules replace, not a deep compare).
- Values that change with time alone (energy refilling, crops growing) are read on the scene's one-second refresh,
  and redrawn only when their shown text changes.
- `store.touch()` marks the doc for saving without waking widgets (bookkeeping such as `seenAt`).

### 2. Feedback events: what just happened

- `state/GameFeedback` is a typed event bus for moments worth a motion or a sound: `harvested`, `worked` (energy
  spent), `harvestJudged` (the server's stars and XP), `levelUp`, `paid`. What the server rolls or decides (stars, a new
  Nível) is emitted on its answer (the session's `answered`), never from the prediction. The scene
  emits them next to the rule call; `farm/FarmFeel` turns them into animations and sounds.
- Kept apart from state on purpose: a server patch (M3) or a reload redraws the HUD from the store without replaying
  animations. Add a new event to `FeedbackEvents` with the screen point where it happened.

### 3. Components: a small kit in `ui/kit/`

| Component | Job |
|---|---|
| `WoodSheet` | Wood frame with parchment inside over a dimmed world (the Bolsa, the Nível menu, the other-tab notice): springs in from its button, the owner lays its content on the paper; `closable: false` for a sheet with no X |
| `CutPaper` | Parchment of any size cut from one big atelier paper picture (four corner crops, nothing stretched, so the grain stays) |
| `Toast` | Short notice under the top bar on `CutPaper`, with an optional icon; a new one replaces the old |
| `FlyingIcons` | Pooled icons flying in an arc to a target (harvest to the bag, coins to the réis) |
| `FloatingLabels` | Pooled outlined numbers over the world: rise and fade ("-2" energy) or rise, hold and fly to the top bar ("+12 XP") |
| `touchPoint.ts` | `aboveTouch`: where the answer to a touch starts, lifted above the finger and pulled inward (audit 01, 3.3) |
| `feel.ts` | `pressFeel` (button press), `pulseFeel` (value changed), `countUp` (number counts to a new value) |

Screens are built from these: `BagPanel` = `WoodSheet` + an item grid, fed by `BagView`s (title, entries, tap
handler) from `farm/bagViews.ts`. A new shop or list is a new set of views, not a new panel.

## Rules

- Every answer to a touch starts at `aboveTouch(point)` (FarmFeel does it for every event), never under the thumb.

- One widget = one class with one job; it owns its game objects, pools them, and creates nothing per frame.
- All sizes, timings and texts are named constants (`constants/ui.ts`: `HUD_BAR`, `BAG`, `FEEL`,
  `HUD_TEXT`, `NOTICE_TEXT`). Pixel sizes are in 1x art px; the 2x move scales them in one place.
- Every bag sheet has one footer (#350): the name alone on line 1; on line 2 the amount the next tap moves, with the
  coin, at the right, and the receipt (`120 X 1 725`, `1 UN`, `NÍVEL 18`, `NÃO SE VENDE`) at the left, never empty. A
  view answers `dealOf(entry)` (`ui/bag/footerDeal.ts`); the amount rolls in place, never jumps lines.
- Screen UI uses `setScrollFactor(0)` and a depth above `UI_DEPTH`; text is placed on whole pixels.
- One input target per panel: make the paper interactive and route taps by position (no hit zones per cell).
  A nine-slice keeps its first hit area, so resize `input.hitArea` with the paper.
- Phaser gives no input to a fully transparent object: fades start from `FEEL.popStartAlpha`, not 0.
- Phaser handles input on its next step: scripted checks wait for the effect (`waitForFunction`), never read it
  right after a click.
- Every new widget or feedback gets a check: a Vitest test for logic, a Playwright check through `window.__ff2`
  for what the player does.
