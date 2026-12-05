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
