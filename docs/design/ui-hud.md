# HUD direction A ("Tabua rustica")

Chosen by the owner on 2026-12-05 from three low-fi directions (docs/design/prototypes/interface.html).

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

## Rendering the mock
`python3 tools/hud-mock.py` writes `art/scenes/hud-arco.json` and `hud-bolha.json` from one layout table;
`mlab scene art <id>` renders them and `art/scenes/mock-mundo.json` (the world behind);
`python3 tools/hud-compose.py <world.png> <hud.png> <out.png>` lays the HUD over the world.

Open: player character art, plots and ground (M1), bubble open animation.
