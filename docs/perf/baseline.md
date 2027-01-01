# Perf baseline

`pnpm perf` walks a fixed route (two laps around the house, the well, the fence and the field) in headless Chromium
and records the last 600 frames. Run it before and after every optimization and add a row here when a milestone
changes the picture.

Headless Chromium renders WebGL in software (SwiftShader) and its frame loop is capped at 60 fps, so these numbers
catch regressions (frame time spikes, draw calls, heap) but say little about a real phone. On a device, open the
game with `?perf` and read `window.__ff2.perfStats()` after walking.

| date | build | profile | avg fps | p95 ms | max ms | draw calls avg/max | heap MB |
|---|---|---|---|---|---|---|---|
| 2026-12-05 | M1 skeleton, provisional map 40x40, 22 pieces | desktop 1280x720 (640x360 art px, x2) | 59.8 | 16.68 | 18.35 | 2 / 2 | 16.3 |
| 2026-12-05 | M1 skeleton, provisional map 40x40, 22 pieces | phone (Pixel 7 profile, 271x601 art px, x4) | 60.0 | 16.68 | 16.68 | 7 / 7 | 18.4 |

| 2026-12-05 | portrait, ~180 art px wide, camera unclamped, paper bubbles | desktop 1280x720 (portrait column, 202x360 art px, x2) | 60.0 | 16.67 | 16.68 | 2 / 2 | 17.4 |
| 2026-12-05 | portrait, ~180 art px wide, camera unclamped, paper bubbles | phone (Pixel 7 profile, 180x373 art px, x6) | 60.0 | 16.67 | 16.68 | 7 / 7 | 19.6 |
| 2026-12-06 | before closing M1: provisional map 40x40, code-drawn farmer | desktop 1280x720 (portrait column, x2) | 60.0 | 16.67 | 16.68 | 2 / 2 | 24.8 |
| 2026-12-06 | before closing M1: provisional map 40x40, code-drawn farmer | phone (Pixel 7 profile, x6) | 60.0 | 16.67 | 16.68 | 7 / 7 | 28.0 |
| 2026-12-06 | basic farm 36x36 on atelier ground, 112 pieces, paperdoll as 6 sprites | phone (Pixel 7 profile, x6) | 60.0 | 16.67 | 16.68 | 12 / 12 | 28.0 |
| 2026-12-06 | same, paperdoll baked into one texture (one sprite) | desktop 1280x720 (portrait column, x2) | 60.0 | 16.67 | 16.68 | 2 / 2 | 29.8 |
| 2026-12-06 | same, paperdoll baked into one texture (one sprite) | phone (Pixel 7 profile, x6) | 60.0 | 16.67 | 16.68 | 7 / 7 | 37.8 |
| 2026-12-06 | main before the M2 farm loop (same machine, same route) | desktop / phone | 60.0 / 60.0 | 16.67 / 16.68 | 16.68 / 16.68 | 2 / 13 | 35.6 / 31.6 |
| 2026-12-06 | M2 farm loop: HUD bar, bag button, crops; field empty (`pnpm perf -- --empty`) | desktop / phone | 60.0 / 60.0 | 16.67 / 16.67 | 16.68 / 16.68 | 2 / 13 | 35.6 / 29.8 |
| 2026-12-06 | M2 farm loop, whole field planted (64 crops, every stage; `pnpm perf`) | desktop / phone | 60.0 / 60.0 | 16.67 / 16.67 | 16.68 / 16.68 | 2 / 13 | 28.0 / 31.6 |

The new route (e2e/perf-walk.ts) walks the basic farm: behind the house, the well, round the field and through its
opening, down the path. Six paperdoll layers cost 5 draw calls on the phone profile; baking them into one texture
brings it back to 7. Heap grew with the boot loading every character sheet in atelier's pack (2 bodies x 3 skins x
all wear): load only the sheets a scene needs once the character creator lands.

M2 farm loop (2026-12-06): `pnpm perf` now plants the whole field first (`fillField` in the debug API, 64 crops at
every stage) so the walk draws the worst case; `--empty` walks the farm as handed over. No change from main on this
machine: crops share the pieces atlas, so they batch with the other pieces; the HUD, bag and growth refresh (once a
second, a pass over the worked tiles) cost nothing measurable. Heap moves a few MB between runs either way (GC timing).

| date | build | profile | avg fps | p95 ms | max ms | draw calls avg/max | heap MB |
|---|---|---|---|---|---|---|---|
| 2026-12-06 | art density 2 (tile 64x32, 2x art, fonts blown up) | desktop 1280x720 (portrait column, x1) | 59.4 | 18.33 | 20.01 | 2 / 2 | 23.4 |
| 2026-12-06 | art density 2 (tile 64x32, 2x art, fonts blown up) | phone (Pixel 7 profile, 360x801 art px, x3) | 60.0 | 16.67 | 16.68 | 7 / 7 | 33.5 |

Density 2 keeps the frame rate and draw calls. GPU memory for the game's textures grows about 3.7x (39 to 145 MB,
measured in the density test); the heap above is JS only. Measure on a low-end phone before closing M2.

M3 farm room (2026-12-07, branch of the farm room PR): the walk runs offline (`pnpm perf`), so it measures the
client refactor (farm work through a session, commands in shared), not the network. Same machine, back to back:

| date | build | profile | avg fps | p95 ms | max ms | draw calls avg/max | heap MB |
|---|---|---|---|---|---|---|---|
| 2026-12-07 | main before the farm room | desktop / phone | 57.0 / 59.9 | 21.67 / 16.68 | 25.01 / 18.34 | 2 / 13 | 35.6 / 26.3 |
| 2026-12-07 | farm room PR (offline path) | desktop / phone | 57.7 / 59.7 | 20.00 / 16.68 | 23.34 / 21.66 | 2 / 13 | 33.5 / 31.6 |

No change beyond run-to-run noise. Online adds per frame: one position report (sent at most ~10 times a second) and
each other farmer in the room (one paperdoll sprite, its shadow and its name, interpolated without allocation).
An online perf walk with visitors is still to do.

| date | build | profile | avg fps | p95 ms | max ms | draw calls avg/max | heap MB |
|---|---|---|---|---|---|---|---|
| 2026-12-07 | work cycles (8 directions x 4 cycles, tools held), character sheets loaded on demand | desktop / phone | 60.0 / 60.0 | 16.67 / 16.67 | 16.68 / 16.68 | 2 / 13 | 26.3 / 24.8 |

Work cycles (critique 01): every character sheet grew to 3420x688 (9.4 MB of video memory each); loaded eagerly,
the 105 sheets of atelier's pack would take 970 MB. The game now loads only the sheets a look wears, bakes them into
one texture and drops the layers (`entities/characterPack.ts`, `characterSheets.ts`, `Paperdoll`). Video memory of
every loaded texture (`window.__ff2.textureMemory()`, phone profile, on the farm): 65 MB, down from 145 MB on main
before this change. Frame rate and draw calls unchanged; the JS heap is lower (no sheet tables kept).

Online only (2026-12-07, Lucas): `pnpm perf` now plays online (dev-login build + the PGlite game server) and walks
a new player's farm: no dev cheats, so the field is no longer filled with every crop. Not comparable with the filled
rows above; the worst case to draw needs a farm grown on the server.

| date | build | profile | avg fps | p95 ms | max ms | draw calls avg/max | heap MB |
|---|---|---|---|---|---|---|---|
| 2026-12-07 | online only, empty field | desktop / phone | 59.7 / 60.0 | 16.68 / 16.67 | 21.67 / 16.68 | 2 / 13 | 23.4 / 23.4 |

Online perf walk with visitors (2026-12-09, M3 farm room follow-ups): `pnpm perf` walks each profile twice, alone and
with 4 visitors in the farm room (bots with no screen, `apps/server/src/testing/visitorBots.ts`: dev players who join
by the farm's name and walk the same route at the client's move rate). Same machine, one run:

| date | build | profile | visitors | avg fps | p95 ms | max ms | draw calls avg/max | heap MB |
|---|---|---|---|---|---|---|---|---|
| 2026-12-09 | reconnect on the same seat, visitor HUD | desktop | 0 / 4 | 60.0 / 60.0 | 16.67 / 16.67 | 16.68 / 16.68 | 2 / 2 | 26.3 / 29.8 |
| 2026-12-09 | reconnect on the same seat, visitor HUD | phone | 0 / 4 | 60.0 / 60.0 | 16.67 / 16.67 | 16.68 / 16.68 | 13 / 20.4 (max 22) | 28.0 / 29.8 |

Four visitors keep the frame rate; the heap grows about 2-3 MB (their dolls and names). On the phone profile each
visitor on screen adds about 2 draw calls: every farmer's doll is baked into a texture of its own, so remote farmers
do not batch with the pieces atlas. Worth packing baked dolls into a shared atlas before busy rooms (village, M4).

Runtime light (2026-12-09, beauty pass step 1): the walk now runs at 22h Brasília (`?perf&hora=22`), the light's
worst case: the screen light map is redrawn whenever the camera moves with a lit window on screen, and the house's
lantern flickers. Same machine, same build, back to back (`hora=12` hides the light map; SwiftShader, noisy):

| date | build | profile | avg fps | p95 ms | max ms | draw calls avg/max | heap MB |
|---|---|---|---|---|---|---|---|
| 2026-12-09 | main before the light | desktop / phone | 59.3 / 59.3 | 18.33 / 18.34 | 18.34 / 20.00 | 3 / 18 | 26.3 / 26.3 |
| 2026-12-09 | light, midday (no map) | desktop / phone | 54.9 / 58.6 | 23.33 / 20.00 | 26.67 / 21.68 | 3 / 19 | 29.8 / 29.8 |
| 2026-12-09 | light, 22h | desktop / phone | 50.4 / 52.9 | 25.00 / 23.34 | 25.01 / 28.34 | 6 / 21 | 28.0 / 28.0 |

Night adds 3 draw calls (light map fill, its pools in one batch from one atlas, the multiply over the screen) and
two full-screen passes at art resolution. SwiftShader renders on the CPU, so those passes cost it 3-6 fps; on a real
GPU a 360x640 pass is negligible. To check on a phone: `?perf&hora=22` and `window.__ff2.perfStats()`.

Texture memory optimization (2026-12-13, merged onto main 2026-12-15):
- `CharacterSheets.acquire()` deduplicates concurrent layer loads and ref-counts sheet retention; `Paperdoll`
  ref-counts baked `DynamicTexture` entries per game and frees them when no doll wears them.
- Ground tileset `chao.png` packed densely (`tools/pack-ground-tileset.ts`, invoked by `tools/export-art.ts`):
  `4096x3136` (49.00 MB) -> `2048x1440` (11.25 MB; −37.75 MB).
- Entry-only textures (entry backdrops, live backdrop layers, biome cards, entry-only widgets) released when
  entering `FarmScene` (`releaseEntryArt`).

## First load on Fast 4G (cold cache)

Measured on 2026-12-15 (`VITE_DEV_LOGIN=1` production build served via `vite preview` in front of `pnpm e2e:server`,
Pixel 7 profile, `/?debug`, cache disabled, Chrome DevTools **Fast 4G** CDP throttling: 9 Mbps down × 0.9 =
1,012.5 KB/s, 1.5 Mbps up × 0.9 = 168.75 KB/s, 165 ms latency; median of 3 runs; wire bytes with gzip on JS/JSON):

| stage | time (s) | cumulative MB | requests |
|---|---|---|---|
| Title visible (`BootScene` done, loading bar on screen) | 3.58 | 1.01 | 134 |
| Title ready (`TitleScene` finished `queueGameAssets`) | 8.83 | 4.69 | 296 |
| Farm playable (`FarmScene` built, farmer dressed, loading veil lifted) | 23.51 | 9.62 | 384 |

Top 5 biggest files of the first load (up to farm playable, wire size):

| # | file | size | phase |
|---|---|---|---|
| 1 | `/assets/atelier/tiles/chao.png` | 1.63 MB (1,667.5 KB) | `TitleScene` (`gameAssets.ts`) |
| 2 | `/assets/audio/music/fazenda_dia.ogg` | 1.47 MB (1,501.4 KB) | `FarmScene` (`FarmSoundscape`) |
| 3 | `/assets/atelier/phaser/pecas_cor.png` | 1.19 MB (1,215.7 KB) | `TitleScene` (`gameAssets.ts`) |
| 4 | `/assets/audio/music/fazenda_noite.ogg` | 1.04 MB (1,068.7 KB) | `FarmScene` (`FarmSoundscape`) |
| 5 | `/assets/atelier/phaser/pecas_n.png` | 0.63 MB (640.8 KB) | `TitleScene` (`gameAssets.ts`) |

Notes:
- Next biggest files: `/_build/index-*.js` (0.51 MB gzipped / 1.82 MB raw, `BootScene`), `/assets/atelier/personagens/homem.png`
  (0.40 MB, `FarmScene`), `/assets/audio/sfx/amb_noite.ogg` (0.36 MB), and biome ambience `amb_<biome>.ogg` (~0.35–0.37 MB).
- `FarmScene.build()` queues all farm music, ambience and SFX (~4.3 MB, ~75 requests) on the scene loader alongside the
  farmer's character sheets, so `await this.player.ready` (and lifting `MapLoading`) waits behind the audio downloads,
  accounting for most of the 8.83 s -> 23.51 s gap.
- 384 individual HTTP/1.1 requests at 165 ms per-request latency also add significant round-trip overhead on top of the
  9.62 MB transfer.


## Weather step (#300, 2026-12-17)

`stepWeather` over the whole 32 x 20 grid (640 cells) on one core of the cloud container, mean of 500 steps in a summer
after a spin-up: **0.83 ms a step** (acceptance: under 5 ms). The server steps once per game hour and makes a forecast
(8 copies x 24 h = 192 steps, about 160 ms) right after, so an hour costs under 0.2 s once an hour.

## Weather on screen (#304, 2026-12-18)

`pnpm perf` (22h, the route above) in the cloud container (2 cores, software GL, so every number is far below a
phone's GPU and only the differences mean anything). main at 1e55af0d against the branch, then the branch under the
debug storm (`pnpm perf -- --tempo=tempestade`: 480 drops, splashes, cloud light, lightning).

| build | profile | visitors | avg fps | p95 ms | max ms | draw calls avg/max | heap MB |
|---|---|---|---|---|---|---|---|
| main 1e55af0d | desktop / phone | 0 | 44.5 / 49.8 | 25.01 / 21.67 | 28.34 / 23.34 | 19.4 / 57.7 | 40.1 / 37.8 |
| #304, server sky (clear) | desktop / phone | 0 | 44.3 / 47.9 | 25.00 / 23.34 | 26.67 / 25.01 | 19.4 / 59.2 | 57.5 / 51.0 |
| #304, debug storm | desktop / phone | 0 | 37.6 / 41.2 | 28.34 / 26.67 | 30.01 / 28.34 | 20.7 / 51.2 | 51.0 / 57.5 |
| #304, debug storm | desktop / phone | 4 | 35.9 / 40.5 | 31.66 / 28.32 | 33.33 / 28.34 | 29.2 / 68.7 | 45.2 / 61.0 |

A clear sky costs nothing measurable (cloud shadows and sway were there before). A storm adds about 3-4 ms a frame
here: 480 drop sprites batch into one or two draw calls, so the cost is fill on the software renderer; drops only
change texture when their look changes. Heap moves 10-20 MB between runs either way (GC timing).

## Bedroom preloaded with the farm (#217, 2026-12-20)

`pnpm perf` at 22h on the same Mac, 600 frames sampled per profile. Each cell gives desktop / phone.
The walk stays outdoors. The bedroom map adds about 24 KiB gzipped at boot and uses the existing atlas.

| build | visitors | avg fps | p95 ms | max ms | avg draw calls | heap MB |
|---|---|---|---|---|---|---|
| 133fa357 | 0 | 59.80 / 58.25 | 16.68 / 21.66 | 20.00 / 33.33 | 19.76 / 53.92 | 68.86 / 45.20 |
| #217 | 0 | 60.00 / 58.35 | 16.67 / 20.00 | 16.68 / 25.00 | 20.10 / 52.10 | 77.63 / 51.02 |
| 133fa357 | 4 | 47.93 / 60.00 | 31.67 / 16.67 | 41.68 / 16.68 | 28.88 / 72.33 | 61.04 / 77.63 |
| #217 | 4 | 60.00 / 60.00 | 16.67 / 16.67 | 16.68 / 16.68 | 28.25 / 72.94 | 54.17 / 57.51 |

No sustained frame cost was visible in these runs. Background tests were running during parts of the
measurements, so the faster desktop run with four visitors should not be treated as a speedup.

## The shared trail with many farms (#671)

Cloud container, software WebGL (no GPU), phone-sized canvas, one player on the trail. Compare the rows with each other,
never with the Mac tables above.

| farms on the trail | frame ms standing | frame ms walking | longest task while a gate is raised (ms) |
|---|---|---|---|
| 2 | 31.7 | 36.6 | 63 |
| 102 | 30.0 | 38.0 | 93 |

The cost of a frame does not follow the number of farms: only what is near the view is listed, and the ground shadows
and clouds cover only the ground round it.

## The painted water (Lucas 2026-12-24)

Cloud container, software WebGL (no GPU), so only shares matter: never compare with the Mac tables above.

A phone's view, one game on two cores. Each view is measured in one page, with the painted water on and
off in turns (96 frames each). "Off" shows only the water tiles, without the drawn glints the shader replaced. "Whole
view" is the first version, which painted and showed all of the view instead of the strips with water (same method,
measured before the light and storm of #706).

| view | off ms | on ms | more | whole view |
|---|---|---|---|---|
| Rio da estrada | 18.4 | 19.8 | 8 % | 24 % |
| Rio da estrada, zoomed out | 14.9 | 16.6 | 12 % | 27 % |
| river bank, farmer mirrored | 16.7 | 17.9 | 7 % | 33 % |
| farm stream in a storm | 28.5 | 30.6 | 7 % | 17 % |
| farm stream at night, a lamp mirrored | 22.8 | 24.0 | 5 % | |
| Morro | 30.7 | 33.0 | 7 % | 22 % |
| village fountain | 28.6 | 28.8 | 1 % | 0 % |

Two players on the Rio da estrada in a desktop window (1280x720) on two cores, as CI plays `e2e/river.spec.ts`, in
frames a second: 31 with main's tiles, 12 painting the whole view, 26 painting the strips. At 12 the scripted fishing taps
came up to 161 ms late, and CI lost the fight four casts in a row; at 26, up to 95 ms.

What made the difference, by a painting of that window (51 ms to 12 ms): only about a quarter of the view is water, so
the land is left out (`WaterStrips`); the shader ends its loops early (a slow GPU works out both sides of an `if`); and
people are mirrored in a picture just large enough for them. A slow device also paints one frame in three at most
(`WATER_PICTURE.framesApart`), and the tiles hidden under the paint are no longer drawn.

The game's own code spends about 0.1 ms a frame on it. Textures: 2 to 6 MB a map. Opening the farm takes about 0.1 s more
here to read the tiles and mirror the banks. An earlier test that worked the water out for every screen px in every frame
cost 77 to 125 % more instead, so the picture stays at art size. Not yet measured on a phone.

## Light, storm, smoke, crops in the wind and butterflies (2026-12-24)

Cloud container, software WebGL (no GPU), phone-sized canvas at 2x, median of 3 x 60 frames, both builds in the same
browser. Compare the rows with each other, never with the Mac tables above.

| place | hour | main ms | this change ms |
|---|---|---|---|
| farm by a planted garden | 10:00 | 74.0 | 74.0 |
| farm by a planted garden | 21:00 | 77.8 | 75.3 |
| village square | 10:00 | 72.9 | 72.8 |
| village square | 21:00 | 81.7 | 79.8 |

Nights got a little cheaper because the glow over the ground is now part of the light map, not a draw of its own.

## The weather on the trail (Lucas 2026-12-24)

Cloud container, software WebGL (no GPU), 101 farms, the farmer standing in the Beira do rio stretch (the trail's densest
trees) at 14:00, all four in one page taking turns. Mean frame in ms; compare the columns with each other only. The first
two differ by nothing but the measuring, so about 6 % is noise here.

| view | weather off | clear sky | rain | storm |
|---|---|---|---|---|
| phone, 360x800 at 2x | 192 | 180 | 193 | 207 |
| desktop, 1280x720 | 146 | 138 | 143 | 147 |

The game's own code spends 0.2 to 0.6 ms more a frame on it. Not yet measured on a real phone.

## The porch jar at its fullest (#206, 2026-12-24)

Cloud container, software WebGL (no GPU), the farm in front of the house at 360x740, 1x, a jar of 25 hours: the most it
ever holds. Median frame in ms over 60 to 120 frames; compare a row with itself only. About 5 % is noise here.

| hour | jar full, waiting | opening, the dearest second | jar empty |
|---|---|---|---|
| 10:30, butterflies | 30.0 | 32.1 | 30.2 |
| 21:30, fireflies | 34.1 | 34.8 | 30.9 |

At night each firefly is a glow over the ground, and the jar and its flock light the porch. The whole opening takes about
4 s whatever the hours. Not yet measured on a real phone: `?perf&nivel=5&pote=25` in a dev-login build.

## Names that find a clear place (#692, 2026-12-25)

Cloud container, software WebGL (no GPU), the village square at noon, 360x740, 1x, other players standing close together
and some walking past. Median frame in ms, names on and off taking turns in one page, three times each; about 5 % is noise.

| crowd | names on | names off | the names' own code, mean / worst frame |
|---|---|---|---|
| 8 other players | 37.6 to 39.1 | 36.6 to 38.1 | 0.24 / 2.4 |
| 10 other players | 36.6 to 38.5 | 36.7 to 39.4 | 0.24 / 3.1 |

A full map (29 others within 3 tiles, 10 of them walking), the rules alone in Node: about 0.1 ms a frame, 95 % of the
frames under 0.3 ms. Looking for everybody's place again, only when somebody stops, leaves or speaks, takes 2.3 ms (median) to
5 ms (worst) once warm. Not yet measured on a real phone.

## Only what is in view is drawn, on every map (Lucas 2026-12-26)

Apple M3 Pro with its GPU (headless Chromium, ANGLE Metal), the real render at 2x (720x1558), phone view zoomed out, a
stormy full moon night at 22h, CPU throttled 6x. Median of 5 turns of 1 s each, on and off in one page. The throttle
only imitates a phone's CPU, never its GPU. Not yet measured on a real phone.

| map | CPU ms a frame, all drawn | CPU ms, in view only | draw calls |
|---|---|---|---|
| village | 7.6 | 5.2 | 348 to 112 |
| Morro | 6.5 | 4.4 | 272 to 96 |
| farm | 5.6 | 4.6 | 89 to 58 |
| trail | 5.5 | 5.3 | 84 to 52 |
| Rio da estrada | 4.1 | 3.8 | 82 to 70 |
| mine | 2.9 | 2.3 | 71 to 51 |

The margin past the screen (`DRAW_MARGIN_PX`), by draw calls in the same view. The CPU times of 64 and 128 px differ by
less than the noise:

| map | all drawn | 512 px | 256 px | 128 px | 64 px |
|---|---|---|---|---|---|
| village | 350 | 236 | 170 | 123 | 112 |
| Morro | 272 | 154 | 128 | 100 | 96 |
| farm | 90 | 82 | 67 | 62 | 57 |

Fast drags (up to 200 px in one frame, both zooms, all six maps): no piece in view was left out in any of about 760
frames, and a paused frame is the same to the pixel with everything drawn. The view is read as the camera draws, so the
margin does not have to outrun a drag.

`pnpm perf` builds with `VITE_E2E`, which draws at 1x: its numbers are not those of the real 2x render.

## Graphics levels (2027-01-01)

Cloud container, software WebGL (no GPU), 360x740 css px, the real render (not `VITE_E2E`), the loop stepped by hand and
the GPU drained after each frame. Mean frame in ms over 24 frames; about 5 % is noise. Software WebGL exaggerates what
each px costs, so read the shares, never the fps. Not yet measured on a real phone.

A phone of 1080 px across (3 screen px to an art px), normal zoom:

| place | before | low | medium | high | ultra |
|---|---|---|---|---|---|
| canvas width | 720 | 360 | 360 | 540 | 1080 |
| farm, noon | 67 | 17 | 19 | 35 | 113 |
| farm by the river, stormy night | 98 | 23 | 30 | 55 | 197 |
| village, noon | 56 | 13 | 16 | 28 | 91 |
| village, stormy night | 86 | 19 | 26 | 46 | 174 |

"Before" was 2x on every phone. High looks the same at 1.5x there, as the screen shows each px as 2x2 whole ones
instead of stretching 2 px over 3. On a phone of 720 px high keeps its 2x: 55 at noon on the farm, before 66. From away
(zoom 0.67) low draws 1.5x: 29 on the farm at noon, 41 there and 35 in the village on a stormy night. The size of the art gave
17 and 23 on the farm, but blurred the eyes. Going from one size to the other took no longer than any other frame, and no wiped
canvas was ever shown.

What weighed for nothing, on every level: the vignette drew its clear middle (18 to 20 % of a clear day's frame at 2x), the
ground shadows drew the ground without one (16 to 18 %; 30 % of a farm's view has a shadow, 60 % of the village's), and 520
raindrops waited on the display list under a dry sky. The same picture, to within 1/255 on 15 px of a million. The empty
rims of the shadow frames took 44 MB of texture memory (225 to 181 MB for the pieces' pages).

## Dragging a building (2027-01-01)

The well dragged in circles over the owner's farm (the free camera's own drag beside it, to compare), cloud container,
360x740 css px at 2x, `?grafico=low`, CPU slowed 4 times. JavaScript per frame in ms; runs differ by some 20 %, so only the
spikes say something.

| Build | Drag, 95 % of frames under | Drag, worst frame | Dragging the view, 95 % under |
| --- | --- | --- | --- |
| Before the day's changes (a2785a2) | 39 | 87 | 18 |
| main before PR 961 (d3f026f) | 45 | 63 | 23 |
| main with the quicker search | 33 | 55 | 19 |
| The quarter-square fit (PR 961) | 48 | 86 | 21 |
| PR 961 with the quicker search | 31 | 47 | 17 |

At each new square the rules look for every way from the gate over the whole farm (`reachableCells`), which was most of the
cost. It now takes only the 4 straight steps, which reach the very same cells as the 8: from about 4 ms to 1.3 ms a search on
the four farm maps (Node, not slowed), with the same mask. What is left of the spikes is the rest of the placement check.

### On a weak phone

The same drag with the CPU slowed 6 times and a finger that never stops (the touch made in the page at each frame: one sent
from outside stood still between two moves, which set off the slow check far more often than a person does). Range of 3 runs
before and 2 after.

| Build | Drag, mean | Drag, 95 % under | Drag, worst frame | Dragging the view, mean |
| --- | --- | --- | --- | --- |
| main (801a6b9) | 41 to 49 | 72 to 93 | 99 to 287 | 30 to 38 |
| after | 26 to 30 | 46 to 48 | 63 to 71 | 23 to 30 |

Dragging a building now costs what dragging the view does. What weighed:

- Phaser asked every piece under the finger for its pixels at each move, and the browser unpacked the whole atlas again to
  answer: one stop of 190 to 320 ms. While something is in hand only what covers the screen is asked (`coverScreen`).
- The ways of the farm were looked over while the piece stayed in its square for 120 ms, which on a slow phone is two frames
  of a moving finger. Now the finger itself has to stop (`FingerRest`).
- Laying out the taken ground made lists for each edge of each base in each cell, and the search asked 9 cells for each one.
  Node, not slowed, all four maps, bare and with 30 decorations: the step of a drag 0.2 to 1.3 ms, now 0.1 to 0.35; the
  whole look over the ways 1.7 to 2.7 ms, now 0.6 to 1.3. Same answers in 300 places for the well and the garden on each.

Drawing (the real render, software WebGL, the GPU drained after each frame, CPU not slowed): 21 ms a frame with a building in
hand, 20 dragging the view. Not measured on a real phone.
