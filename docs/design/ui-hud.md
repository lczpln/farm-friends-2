# HUD direction A ("Tabua rustica")

Chosen by the owner on 2026-12-05 from three low-fi directions (docs/design/prototypes/interface.html).

## Portrait and camera (owner, 2026-12-05)
- The game is played on a phone held upright: HUD 270x480 art px (1080x1920 screen).
- The world is drawn at a bigger zoom than the HUD: 180 world art px across the portrait width (6 screen px each
  on a 1080-wide phone; the HUD stays 270 art px, 4 screen px each). The owner found 2x (135 px) too close.
- The camera follows the player up to the map's edge; past the map the screen shows black.
- Action bubbles and their labels are paper (`materials/papel.json`, presets `Bolha` and `Etiqueta`, dark
  `fonts/rotulo.json` text). HUD panels stay wood.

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
`python3 tools/hud-mock.py` writes `art/scenes/hud-arco.json` and `hud-bolha.json` from one layout table;
`mlab scene art <id>` renders them and `art/scenes/mock-mundo.json` (the world behind);
`tools/hud-compose.py` lays them together (`--world`, or `--ground`/`--things` with `--world-pixel 6 --edge 140` for the
portrait mock: the ground past the map's iso edge turns black). Portrait scenes: `hud-retrato-arco`,
`hud-retrato-bolha`, `mock-chao-retrato`, `mock-coisas-retrato`; `materials/grama.json` is the mock ground.

Open: player character art, plots and ground (M1), bubble open animation.
