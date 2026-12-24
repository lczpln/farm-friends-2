# Installed game and first launch

The JPGs in this directory are visual references only. The editable art lives in the game's Atelier project. The sources for the [hen and chick](../../../apps/client/public/pwa/hen-512.png), [sunrise](../../../apps/client/public/assets/atelier/cenas/pwa-amanhecer.png) and [sign](../../../apps/client/public/assets/atelier/cenas/pwa-placa.png) use the project's palette, drawn poses and screen scenes. The renderer places the game's trees, stone house, barrel, well and corn at native scale. The title uses the lettering of `art/fonts/titulo.json` and the HUD's `painel-tabua` material. The painted poses belong only to their scenes, so the Phaser pack excludes the duplicate character sheets.

- Edit the palettes and rows in `art/characters/pwa-*.json` and compositions in `art/scenes/pwa-*.json`. Both icons use the same `galinha` GLB as the loading animation and the site. They show `ciscar` facing right at frame 1, the chick and shadow from `art/characters/pwa-icone.json`, a flower with a small tuft at the lower left and two faint `tufo` patches in the `Ralo` preset. The 40 × 40 scene supplies the regular icons, and the 50 × 50 scene adds room for masks. The lettered sign belongs to the opening screen.
- The backdrop adds 52 art pixels of sky and 156 of grass around a 360 × 640 composition. HTML, Phaser and the offline page crop 25% of the excess at the top to keep the sun and roof below the sign. The separate sign measures 324 × 136. The hen on the loading bar runs in Phaser, and the upright picture holds no other bird: a painted hen that near the bar read as a second one (Lucas 2026-12-24).
- Tablets and desktops (width / height from 10:17 on) get `pwa-amanhecer-largo`: 1536 × 640, the same house, sign and bar places, with the farm open to both sides. A 3:4 tablet sees the middle 480 columns, 16:9 the middle 1138, 21:9 nearly all of it, so what matters stays near the middle. Its poses hold the same road and chick, plus the corn bed (the game's own `chao` tiles) and one shadow layer for all its pieces; if you move a piece, redraw its shadow in `sombras`. On a tablet lying down the game is a column, so the page's picture stays under the canvas and fills the sides (`ui/pageSplash.ts`).
- The static poses in `pwa-amanhecer` store the road, its texture, the corn bed (the game's own `chao` tiles) and the ground shadows separately. The road follows the actual `chao` tile corners, projected from (170, 481) with 64 × 32 diamonds. Earth corners run from (0, 0) to (0, 4), then (7, 4) and (7, 16). The two road layers encode the tiles in the project's palette. The single shadow layer combines the pieces’ ground masks at 35% opacity. If you move a piece, move its shadow too. Export needs only the checked-in art project.
- Use the current `main` of `lczpln/asset-atelier` in the sibling folder. This pass used `396f1bbd`. From the game root run the following commands. Export restores the shared art cache before rendering and uses nearest-neighbour sizing for the four platform icons.

```sh
node ../asset-atelier/mlab.mjs check art
for scene in pwa-icone pwa-retrato pwa-amanhecer pwa-amanhecer-largo pwa-placa; do
  node ../asset-atelier/mlab.mjs critique art "scene:$scene"
done
pnpm art:export
node ../asset-atelier/mlab.mjs verify art
pnpm check:maps
```

The character checker expects a moving body. It flags disconnected shapes in the shadow, chick and lettering layers. Scene critique reports 44 isolated pixels in the farm scene, including foliage in the existing trees, and small grass highlights in the icons. Rendering the scene without each tuft in turn confirms that the left `Ralo` patch contributes (5, 6) in the regular icon and (10, 11) in the maskable crop. The small `P` tuft beside the flower contributes (4, 32) in the maskable crop. Export verification checks exact reproduction separately.

## Download and recovery

A production build at `/jogar/` registers a worker for that scope. Only versioned resources under `assets/` and `maps/` enter Cache Storage. After the opening artwork and the two manifests load, the title screen downloads the selected files before Phaser requests the large atlases and maps. This lets the worker serve those requests even on WebKit, which may still transfer some opening files twice. The progress label counts files successfully stored, including previously completed files. The bar reserves the next tenth for Phaser to load the pack. If storage or registration fails the player may retry or continue online. Missing required startup files need a reload. Standalone launch without a connection offers a retry page and uses cached artwork when available. Gameplay still requires the server.

The browser recovery panels use the same Atelier wood, paper and bitmap fonts as the in-game session takeover panel. The Vite plugin in `apps/client/vite/entryNotice.ts` composes the labels from existing glyphs at build time. It embeds the retry controls in the HTML and installed worker. The worker carries a copy of the title sign, so even an empty asset cache leaves a readable recovery screen. Test the built output because the source worker contains a placeholder. First-ever offline visitors still need one online visit to install the worker.

A newer release reuses unchanged URLs. A different response digest during a deployment stops the sync before the cache write. Cleanup runs after successful sync when the release fingerprint still matches the server and no other game tab is open. Otherwise it waits for a later launch. Cold launch always requests fresh HTML.

### Choosing what to download

`apps/client/src/scenes/downloadVersions.ts` filters the initial download only. The server and the release version table retain every file, so later Phaser requests for omitted assets still use their versioned URLs and can fetch them online. Tiled's editor PNG and TSX files under `maps/tilesets/atelier/` stay out of the download. The game uses the TMJ maps and TSJ tilesets, served as JSON for compression. A pack with `pecas_luz` uses the colour and normal textures and can omit the unused painted atlas. Older packs keep the painted atlas.

For new audio, export the sound and include its ID in the scene's `GameAudio.load` list. Check that `sceneSoundIds()` in `apps/client/src/audio/sceneSounds.ts` includes that list. It already collects every biome's farm sounds, village, mine, trail, decorations and entry sounds. Share a new scene's list with this function so its sounds are cached on first launch. Families expand to every variant. Phaser's `AudioFile.getAudioURL` chooses the playable file in manifest order, just as it does when loading the scene. The cache also reserves the existing chest and Danilo sound IDs without changing when those sounds play. Run `pnpm exec vitest run apps/client/src/scenes/downloadVersions.test.ts` to check the IDs against the exported manifest and exercise format selection.

### Character layers in deploy builds

`apps/client/vite/characterPalettes.ts` groups character sheets with identical Aseprite data except for `meta.image`. It changes only the staged deploy files. The Phaser pack keeps every key and points compatible variants at a shared atlas JSON and an opaque lossless WebP. Each pixel indexes the tuple of RGBA colours across all variants, which preserves patterns, shadows and seams at different skin tones. The index is `R + 256*G + 65536*B`. The pack's zero-based `palette` selects a base64 string from the atlas's `palettes` array, with four RGBA bytes per index. Single images and groups over 4,096 colours keep the ordinary Aseprite path without `palette`.

The worker caches the deployed files under their versioned URLs. `CharacterSheets` decodes only the layers a look wears, one at a time, and uploads the restored pixels to Phaser. The layers are released after the paperdoll renders. Each layer still contains all of its actions to keep the request count low. Adding an action can therefore invalidate the entire layer and its atlas, including frames for unchanged actions.

### Returning from the background

On visibility restoration the map pauses input and checks the live seat with a ping. Time spent away alone never expires a seat. A slow reply shows the framed reconnecting notice after 400 ms. After four seconds without a reply the client closes the silent transport and lets Colyseus attempt the same seat. A successful reconnect resumes play after an acknowledgement. A refusal starts the sunrise screen immediately and keeps it through any failed joins. The button for a farm opened elsewhere remains a separate, explicit way to take back the seat. Travel between maps retains its original curtain.

## Local QA

Run `pnpm --filter @ff2/client build:deploy` followed by `pnpm --filter @ff2/client exec vite preview --mode deploy --host localhost`. Use a clean browser context for each first launch. Tests use localhost, without signing in.

- With the filtered deploy, Chromium and WebKit mobile viewports cached 584 files when OGG and M4A were both supported. The exact count depends on the export and available codecs. Reload transferred zero asset and map bytes in both browsers. The cache contained no API or account requests.
- Chromium interruption after 369 completed writes resumed successfully. Simulated registration denial and quota errors both offered retry. A missing required font triggered the startup retry. WebKit used an interrupted local origin to test network loss.
- With all Cache Storage entries deleted and the worker still installed, Chromium and WebKit showed the offline sign and working retry control. Both repopulated the cache after reconnection.
- During an offline run, artwork and maps returned 200. Cached audio supported a bounded range, an open range and a suffix with 206, and returned 416 for an invalid offset. The API remained unavailable. Reloading offline showed the retry page. Restoring the connection reopened the game.
- An older release fingerprint and a concurrent tab each prevented cleanup. With one current tab the next sync recovered a deliberately evicted track and removed two simulated obsolete entries. Only the missing track was rewritten.
- Check square, rounded and circular icons at 32 and 48 pixels. Compare HTML and Phaser at 320 × 568, 375 × 812 and 390 × 844 and in a desktop portrait column.

For in-game recovery use the local Playwright server and disposable dev players. Run the connection cases in `e2e/online.spec.ts`, the title retry in `e2e/entry.spec.ts` and the gate trip in `e2e/village.spec.ts` after asset packing completes. The long-absence check used a frozen Chromium page, simulated visibility events and a server-side socket cut for 63 seconds. On wake the server refused the old seat. The client stayed blocked until a single new join completed.

## Still required on devices

Keep issue #502 open. Install over HTTPS on physical Android and iOS devices and inspect the system launch screen, mask, status bar, home indicator, standalone re-entry and screen rotation. Test carrier data, actual storage pressure and OS eviction, background suspension and an upgrade across two deployed releases with a second tab open. Check reconnection to an authenticated game server. Local emulation does not establish those results.
