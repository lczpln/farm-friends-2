# farm-friends-2: rewrite plan

Repository: lczpln/farm-friends-2 (renamed from farm-friend-2).

Status: **proposal, awaiting the owner's ok** (2026-12-05). Nothing here is coded yet.

Source game: `lczpln/farm-friends` (master `e247bc6`, 2026-02-10; plus the unmerged
`feature/in-memory-game-state` branch, 2026-10-15, whose plan docs are the best record of the server's pain points).

## 1. What the old game is

Farm Friends is an **online, asynchronous social farm** in pt-BR, played as a PWA on phones. There is no walking: the
farm is a fixed screen of plots (HTML/CSS in Nuxt 4 + Vue 3), and every action is a REST call to a Nitro server with
PostgreSQL (Drizzle), Better Auth and Socket.IO for realtime.

### 1.1 Features and rules (to keep)

| System | Rules worth keeping (source of truth today: `shared/`) |
|---|---|
| Plots | 3 plots at start, more bought with `upgrade-slot`. Plant a seed, wait **real time** (30 s for wheat up to 5 h 20 min for the last of 20 crops), harvest 2-6 products. |
| Items | 20 seeds / 21 crops, 7 fish, 4 fertilizers, 3 dog treats, axe + 3 boats, 2 upgrades. Typed item system in `shared/items/` (types, data, helpers), level-gated by `minLevel`. |
| Quality | 4 tiers (common, 1-3 stars), price x1 / 1.25 / 1.75 / 2.5. Weights by fertilizer (`shared/constants/quality.ts`). |
| Energy | Max 100, +1/min (x1.5 at night 18:00-06:00 BRT), plant 6, steal 12, cut tree 8, -25% cost at night. |
| XP / level | Per-crop XP, levels unlock seeds, forest (lv 20), fishing (lv 30). |
| Social | Follow friends, visit their farm, **steal** ripe crops (thief 60 %, owner 40 %), dog guard (50 % block chance while fed), reputation titles from steal stats, notifications and web push. |
| Shop | Buy seeds/fertilizers/treats/upgrades, sell crops and fish (batch). |
| NPCs | Seu Zeca (fishing: boats, group expeditions up to 4 players, 5 locations), Mané (axe, forest), Tio Cedinho (delivery missions), Tia Lurdinha. Regional dialogue lines (`shared/constants/scenes.ts`). |
| Forest | 6 trees per player, respawn 30 min, 1-4 wood. |
| Fishing | Expeditions with a join window (5 min), group bonus +25 % per player, fishing XP and titles, fishing leaderboard. |
| Meta | Daily check-in, achievements (bronze/silver/gold), weekly leaderboard seasons, global chat, changelog, seasonal themes (Christmas, Carnival). |

### 1.2 Pain points (why rewrite)

Server (measured in `docs/plans/in-memory-game-state.md` on the old repo's branch):
- One DB connection (`server/utils/db.ts`, `max: 1`): 50 concurrent requests make a harvest take 134 ms and a steal
  407 ms just queueing. A bigger pool exposes a steal **deadlock** (15 in 2,400).
- Races outside transactions: 21 files write player state, only plant/harvest/steal lock. N parallel buys give N items
  for the price of 1.
- `isNight` with dayjs timezone costs 68 µs per call; energy regen 450 µs. BRT is fixed UTC-3, plain arithmetic does it.
- 1,238 lines of transaction and lock code for two rules (harvest, steal).

Client (read from the code):
- The farm is DOM + CSS (`FarmSlots.vue` 685 lines, `index.css` 1,260 lines with repaint warnings in CLAUDE.md), not a
  canvas: every plot, timer and effect is a DOM node with its own reactive state; Game.vue holds ~20 dialogs.
- Countdown sync is hand-rolled (`useSync.ts` 673 lines, `useGameTime.ts` 356), state spread across 38 composables.
- 14 MB of loose webp assets in mixed styles (no atlas, no shared art style).

What carries over: the **rules and data** in `shared/` (items, quality, energy, fishing, achievements, reputation),
and the in-memory server design from the October branch (memory is the truth, one JSONB doc per player, synchronous
`validate -> decide -> apply` actions, flush every 5 s). Not the Nuxt app, the DOM rendering or the lock code.

## 2. What changes in farm-friends-2

- A **walking character on an isometric map** (genre of Stardew Valley; mechanics only, no copied art, names, maps or
  UI). The farm, shop, forest, river and NPCs become places on maps you walk to, not screens and dialogs.
- **Canvas/WebGL rendering** with atlases, y-sorting and culling instead of DOM nodes.
- **All art from asset-atelier** in the casa-pedra style (iso 2:1, warm tone line, light from upper left).
- Real-time crops, energy and the social loop (visit + steal + dog) stay: they are the game's identity.

## 3. Engine: Phaser 4 + TypeScript (recommended)

| | Phaser 4 (TS, Vite) | Godot 4 (GDScript) |
|---|---|---|
| Web (the only target now) | Native: a JS bundle of a few hundred KB, instant start, PWA as today | WASM export, multi-MB download, slower start; the web export is Godot's weakest platform |
| Share rules with the server | **Same TypeScript** `shared/` package runs on client and server; the old `shared/` ports almost as is | Rules written twice (GDScript client, TS server), drift risk on energy, quality, steal |
| Atelier export | Aseprite JSON sheets + PNG atlases load natively (`load.aseprite`, `load.atlas`) | Supported too (`godot/montar.gd`, `personagens.gd`) |
| Mobile later | PWA now (as the old game); Capacitor wraps the same build for stores | Native exports, the stronger option if the game ever goes native-only |
| Agents / tests | Plain TS, Vitest, headless Playwright: everything runs in the cloud container | Needs the Godot binary in CI, harder to script |

Phaser 4 is stable (4.0 "Caladan", 4.1, 4.2.x in 2026) with a rewritten WebGL renderer. For an online game whose rules
live in TypeScript and a web-first target, it removes a whole layer (no duplicate rules, no WASM). Godot stays the
better pick only if the game turns into an offline native mobile game; the art does not care, atelier exports both.

Rejected: plain PixiJS (renderer only, we would rebuild input, cameras, tweens, tilemaps), Nuxt (DOM again).

## 4. Architecture

```
farm-friends-2/
  art/                 atelier project (style, materials, pieces, characters, tilesets) - already here
  packages/shared/     pure TS: items, quality, energy, time (fixed UTC-3), xp, actions (validate -> decide -> apply)
  apps/client/         Phaser 4 + Vite PWA
    scenes/            Boot (load atlases), Farm, Town, Forest, River, FriendFarm; UI scene on top
    world/             iso math (tile <-> screen), map loader, y-sort layer, collision footprints, camera
    entities/          Player, NPC, Crop plot, Tree, Dog - plain classes, pooled sprites
    net/               API client + socket, client-side prediction with the same shared actions
  apps/server/         Node (Fastify or plain Nitro), in-memory store, Postgres JSONB docs, Socket.IO
  maps/                Tiled project, maps (.tmj) and custom types
  tools/               bench-casa.py, export script (atelier -> apps/client/public/assets), map check
  docs/plan/           this plan
```

Key choices:
- **Shared actions.** Each action is a pure synchronous function on a `PlayerState` doc, run on the client for
  instant feedback and on the server for authority (the server's result wins). This is the October branch's design,
  extended to the client.
- **Iso world.** Logic in tile coordinates (x, y on the ground), drawing in screen space: `sx = (x - y) * 16`,
  `sy = (x + y) * 8` for a 32x16 art-px tile. Player moves freely (8 directions, WASD/arrows/joystick) in tile space;
  collisions against each piece's ground footprint (atelier knows the box of every solid). Depth = ground y of the
  sprite's foot (y-sort).
- **Pixel-perfect.** Art exported at 1 art px, the game renders at a fixed internal size (480x270, the art project's
  `interface` size) scaled by an integer factor (x4 on 1080p), `pixelArt: true`, `roundPixels: true`.
- **Maps: Tiled** (decided 2026-12-05). Isometric Tiled maps (`orientation: isometric`, tile 32x16 art px), saved
  as JSON (`.tmj`) and loaded by Phaser's tilemap loader. Layers:
  - tile layers for the ground, painted with an atelier **iso** tileset exported as a Tiled tileset (`.tsx` with a
    corner Wang set), so the terrain brush picks the transitions;
  - an object layer `pieces` with atelier pieces (house, props, trees) as tile objects from an image-collection
    tileset, each with its foot pivot from the atelier manifest; the game y-sorts them with the player;
  - object layers for logic: `collision` (polygons on the ground; default footprint generated from the manifest),
    `doors` (warp to map + spawn), `zones` (plots, shop counter, NPC talk area, fishing spot) and `spawns`, with typed
    custom properties (Tiled custom types file in `maps/`).
  A loader turns the Tiled JSON into the game's map model (collision grid, zones, doors), so scenes never read raw
  Tiled data. A check script validates every map (known pieces, doors point to real maps and spawns, no unnamed
  zones) and runs in CI.
- **Atelier -> Tiled export.** Atelier writes `.tsx` today only for square tilesets; an iso diamond tileset (32x16,
  corner Wang) and an image-collection `.tsx` for pieces are engine changes in asset-atelier (branch + test), done at
  the start of M1.
- **Performance budget:** 60 fps on a mid-range phone; one texture atlas per map + one for characters + one for UI;
  culling outside the camera; object pooling for crops, drops, particles; no allocation in `update()`; timers derived
  from timestamps (no per-plot intervals). Measure with a fixed scripted walk (FPS, frame time p95, draw calls, heap)
  before and after every optimization.

## 5. Milestones

Each milestone ends with a playable web build, its tests, and a judge's pass on the new art beside the house.

| # | Goal | Done when |
|---|---|---|
| **M1** | **Walk the farm.** Vite + Phaser 4 + TS skeleton, a Tiled iso map painted with an atelier iso tileset, the casa-pedra house and the 7 props placed, the farmer (atelier character, 4 directions, idle + walk) walking with collisions and y-sort, camera follow, integer scaling. Offline, no server. | Walk around the house on desktop and phone at 60 fps; Playwright smoke (loads, moves, no console errors); perf baseline recorded. |
| M2 | **Farm loop offline.** `packages/shared` with items, quality, energy, time; till/plant/harvest (watering optional, a balance call) on plots by walking up and pressing act; real-time growth with 3 crop stages; inventory bar; local save. | Shared rules ported from the old `shared/` with their tests passing; 5 crops' art in 3 stages. |
| M3 | **Server + accounts.** In-memory store with JSONB docs (October design), Better Auth, same shared actions on the server, prediction on the client. | Two browsers, same account, no desync; concurrent buy/steal tests. |
| M4 | **Town: shop + NPCs.** Walkable town map, shop counter, NPCs standing with dialogue (regional lines kept), sell/buy. | All shop rules from the old game. |
| M5 | **Social.** Visit a friend's farm (load their map), steal ripe crops, dog guard, notifications, reputation. | Old steal/dog tests ported. |
| M6 | **Forest + fishing.** Forest map with trees to cut (axe), river with Seu Zeca and group expeditions. | Old forest/fishing tests ported. |
| M7 | **Meta + launch.** Check-in, achievements, leaderboard, chat, push, seasonal themes; PWA; data migration from the old database (if wanted). | Staging run with bots; owner's ok to switch. |

## 6. Assets to make with atelier (casa-pedra style)

Materials first: reuse the project's (tabuas, telha, pedra-base, aduelas, *-kit); new ones marked *new*.

**M1 (walk the farm)**
1. Ground tileset, iso 32x16: grass (3 variants), dirt path, tilled soil (dry/wet), path-to-grass edges. *new*
   materials: grama, terra, terra-arada.
2. The farmer: humanoid rig derived to the house's scale (door is ~20 art px tall, so the figure about 22-24 tall:
   `MLAB new-rig ... --height 23`), 4 directions (down, up, side + mirror), cycles idle 2 + walk 4. Own design
   (hat, shirt, overalls; no existing game's character).
3. Existing: casa-pedra, casa, barril, caixote, poco, cerca (+ corner and gate), arvore, pinheiro, arbusto.
4. Small fill: rock, stump, flowers tuft, grass tuft (pixel art, within a tile).

**M2 (farm loop)**
5. Crops: 20 crops x 3 stages (seed, growing, ready), within a tile, drawn in pixels; start with wheat, corn,
   tomato, carrot, pumpkin.
6. Plot states: empty soil, planted, wet; harvest sparkle effect; product icons (20) for the inventory.
7. Tools on the character: hoe, watering can, basket (`use` and `carry` cycles).
8. UI: panel 9-slice, inventory slot, energy bar, coin/xp icons (atelier materials + fonts).

**M4-M6**
9. Town: shop building, market stall, sign, bench, lamp post; NPCs Seu Zeca, Mané, Tio Cedinho, Tia Lurdinha as
   variants of one rig.
10. Forest: tree cuttable (full, stump, regrowing), log pile, axe.
11. River: water tiles (animated), dock, 3 boats, 7 fish icons.
12. Dog (quadruped rig: idle, walk, sleep, alert), chicken/cow later.

Every asset: `MLAB check art`, render beside the house with `tools/bench-casa.py`, judge by eye, export to
`apps/client/public/assets/` (PNG atlas + Aseprite JSON + manifest).

## 7. Risks

- **The character is the biggest art risk.** Atelier's pixel characters are drawn pose by pose on a rig; an iso map
  with a character from 4 screen directions is a common compromise, but if 8 directions read better we need road B
  (volume on a skeleton). Settle it in M1 with the bench, before 20 crops are drawn.
- **Scale.** The house is ~150 art px wide; tile 32x16 and a ~23 px character must look right beside it. M1 decides.
- **Rules drift.** Port `shared/` with its tests first; game feel changes (e.g. walking to plant) may need rebalancing
  of energy and grow times.
- **Two games in production.** The old game keeps running until M7; decide whether its players' data migrates.

## 8. Open questions for the owner

1. ~~Online or solo~~ Decided 2026-12-05: online from M3 (M1-M2 offline, server and accounts in M3, steal in M5).
2. Migrate the old players' progress at launch, or start fresh?
3. Real-time crops (as today) or an in-game day clock (Stardew-like)? This plan keeps real time.
