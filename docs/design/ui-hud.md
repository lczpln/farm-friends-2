# HUD direction A ("Tabua rustica")

Chosen by the owner on 2026-12-05 from three low-fi directions (docs/design/prototypes/interface.html).

## Portrait and camera (owner, 2026-12-05)
- The game is played on a phone held upright: HUD 270x480 art px (1080x1920 screen).
- The world is drawn at a bigger zoom than the HUD: 180 world art px across the portrait width (6 screen px each
  on a 1080-wide phone; the HUD stays 270 art px, 4 screen px each). The owner found 2x (135 px) too close.
- The camera follows the player up to the map's edge; past the map the screen shows black.
- Action bubbles and their labels are paper (`materials/papel.json`, presets `Bolha` and `Etiqueta`, dark
  `fonts/rotulo.json` text). HUD panels stay wood.

## Soil work and camera (owner, 2026-12-05)
Chosen after comparing three ways in docs/design/prototypes/plantio ("way 3"):
- Tap a tile: its action bubbles open. Empty ground shows "Andar" (walk) first, then "Arar".
- Press a bubble and slide over tiles: every tile the finger crosses gets that action (drag-from-menu, as in
  Hay Day/Township); lift to end. A plain tap on a bubble instead holds the tool: a paper strip "Na mão" replaces
  the bottom menu, taps or drags paint tiles, "Pronto" ends.
- Plantar opens an arc of seeds with counts, or is the seed itself when the Bolsa holds one kind; the watering can has charges, refilled at the well.
- The farmer works through the marked tiles on their own, nearest first; the energy cost shows over the finger.
- Better tool tier = bigger brush (level 3 = 3x3). Double-tap a ripe plot harvests it.
- No hotbar. Menu (Bolsa, Cartas, Mapa, Amigos) at the bottom, in thumb reach; the top bar is information only.
- Camera: two fingers drag the camera (owner's idea); one finger dragged on the ground also pans. The camera
  follows the farmer again when they are told to walk.

## Interaction
- Tap the ground to walk. Tap an object: the character walks to it, then its actions open as bubbles.
- One action: one bubble above the object, label above it. Several: an arc above the object, labels outside the
  arc (left bubble's label to the left, top one above, right one to the right) so they never overlap.
- The arc never rises into the top HUD; it stays clear of the side menu.

## Art (asset-atelier, art/)
- `materials/painel-tabua.json`: the wall planks of the house as a panel (dark border, rounded corners). Presets
  `HUD` (panels, buttons) and `Bolha` (the round action bubble).
- `materials/encaixe.json`: the same planks in `madeira-escura`, for hotbar slots.
- `fonts/hud.json`: the engine's pixel face, `janela` fill with `contorno` outline (Portuguese accents included).
- `icons/*.json`: 21 icons, 16 art px, drawn in the palette (actions, hotbar tools, menu, energy, money, weather).
  Keep every stroke 2 px or more: the style's inside outline eats a 1-px stroke.
- New palette colour `fruta` (#c0473a): fruit, heart, notification badge.

## Layout (art px, 480x270)
- Top left: energy icon + bar + value, money icon + value. Top right: weather icon, temperature, day and clock.
- Right column: Bolsa, Cartas (badge with count), Mapa, Amigos; 42x36 buttons with icon and label.
- Bottom centre: 6-slot hotbar, selected slot framed in `palha`.

Portrait layout: one wood bar across the top (energy, money, weather, clock), side menu on the right below it,
hotbar at the bottom centre within thumb reach.

## Rendering the mock
`pnpm exec tsx tools/hud-mock.ts` writes `art/scenes/hud-arco.json` and `hud-bolha.json` from one layout table;
`mlab scene art <id>` renders them and `art/scenes/mock-mundo.json` (the world behind);
`tools/hud-compose.ts` lays them together (`--world`, or `--ground`/`--things` with `--world-pixel 6 --edge 140` for the
portrait mock: the ground past the map's iso edge turns black). Portrait scenes: `hud-retrato-arco`,
`hud-retrato-bolha`, `mock-chao-retrato`, `mock-coisas-retrato`; `materials/grama.json` is the mock ground.

Done in M1: player character (paperdoll), ground and plots (atelier's `chao` tileset), way 3 soil work.
Open: the bubbles and the "Na mão" strip still use code-drawn paper and colour squares; move them to a HUD layer
with atelier's icons and labels (as in the hi-fi mock), bubble open animation.
