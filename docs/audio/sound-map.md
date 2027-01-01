# farm-friends-2: sound map

Every sound the game needs, from `docs/design/game-design.md` (sections 4-9) and the interface/fishing prototypes.
Sources live in `audio/*.cx.js` (chirp DSL, see "Engine"); `pnpm audio:export` writes `.ogg` + `.m4a` for sfx and
`.m4a` only for music to `apps/client/public/assets/audio/`. Ids are Portuguese, like the art pieces. Status: **v1** = first pass made,
**later** = waits for its system.

## Direction

- **Cozy interior of Minas.** Warm and acoustic in feel: plucked strings (viola caipira, violão, cavaquinho),
  accordion (sanfona), pífano/flute, zabumba, triângulo, wooden percussion. No harsh chiptune squares in the
  foreground: soft waves, filtered noise, a little room reverb.
- **Family audience, 40+ players.** Nothing shrill or startling; alerts (bite, caught thief) are clear but short.
  Feedback sounds say what happened: up = gain (harvest, sale, level), down = loss (fish escaped, denied).
- **Variants** for anything that repeats (steps, tool hits, harvests): `_1.._3`, picked at random by the client,
  plus a small random pitch (±1 semitone) at play time.
- **Families share a timbre:** UI is wood (soft "toc"), money is small bells/coins, tools are body + noise
  transient, water is filtered noise + sine bubbles.

## Mix targets

| Bus | Peak | Notes |
|---|---|---|
| Music | ≤ -2 dBFS (limiter) | Ducks ~6 dB under jingles and dialogue |
| Ambience/weather | ≈ -30 to -34 dBFS RMS (heavy rain, strong wind louder) | Crossfade 2 s between biomes / day-night / weather |
| SFX | -6 to -12 dBFS | Similar sounds at similar levels |
| UI | ≈ -12 dBFS | Quieter than world SFX |

Loops are seamless (tail wraps onto the start). Ambience loops are 20-30 s so the repeat is hard to hear; the
client may add one-shots on top at random (rooster at dawn, distant dog, hawk).

## UI and feedback (`audio/ui.cx.js`)

| Id | When | Status |
|---|---|---|
| `ui_toque` | Any button/tap | v1 |
| `ui_bolha` | Action bubbles open (arc of paper bubbles) | v1 |
| `ui_confirmar` / `ui_voltar` | Confirm / back, "Pronto"; `ui_confirmar` also ticks each harvest star, rising (0, 4, 7 semitones) | v1 |
| `ui_abrir` / `ui_fechar` | Panel (inventory, shop, notebook) open/close: paper | v1 |
| `ui_aba` | Tab switch | v1 |
| `ui_negado` | Not allowed (no energy, full, locked) | v1 |
| `ui_tecido` | Character screen: a clothing or hair option changes (muffled wooden tap, −19.5 dBFS: it is tapped many times in a row) | v2 |
| `ui_dado` | Character screen: the dice draws a random look (dice roll) | v1 |
| `ui_sorteio` | Farm creation (#710): one soft knock per biome that goes by in the draw, −16 dBFS; the client lowers it 1 semitone over the 12 steps | v1 |
| `obra_pronta` | Scaffold becomes a finished building or workbench finishes a machine (#240), −10 dBFS | v1 |
| `selo` | Unlock seal appears (#274), paper pop and a short bell, UI −12 dBFS | v1 |
| `pena_risca` | The quill writes the farm's name on the deed (#710), 3 scratches, UI −20 dBFS | v1 |
| `lacre_carimba` | The hand stamp slams on the deed's wax (#710): table thump, handle knock, paper slap, then the wax letting go, −7 dBFS | v1 |
| `notificacao` | Toast: letter arrived, dog barked at home, friend visit | v1 |
| `moeda` / `venda` / `compra` | One coin / sale at Tia Lurdinha / purchase | v1 |
| `item_pegar` | Item to inventory | v1 |
| `tirar_bolsa` | A tool or seed comes out of the Bolsa into the hand (leather rustle + light clink) | v1 |
| `guardar_bolsa` | The tool in hand goes back into the Bolsa (rustle falling + the flap's pat) | v1 |
| `xp_ganho` | The "+XP" lands in the Nível medal (soft rising sparkle) | v1 |
| `carregado` | The loading hen reaches the end of her straw on a map load (farm, village) | v1 |
| `inventario_cheio` | Barn/inventory full | v1 |
| `energia_baixa` | Energy under 15 | v1 |
| `carta` | Letter in the farm mailbox (level unlocks) | v1 |
| `papel_rasga` | The "i" of a shop sheet: a strip of the paper tears from right to left and bares the facts. Thick paper pulled slowly by hand, one low soft gesture of about 0.55 s, nothing sharp (Lucas 2026-12-26: the bright crackling one was irritating), −14.3 dBFS | v2 |
| `papel_volta` | The torn strip unrolls back and lies flat: a low soft brush, a light pat at 220 ms, −16 dBFS | v2 |
| `pagina_caderno` | Notebook page found | v1 |
| `ui_ana` | Short rising chirp at the start of a conversation with Ana | v1 |
| `fala_<npc>_1..9` (`tio`, `tia`, `ferreiro`, `feirante`) | NPC voice in an invented language built from Lucas's recorded syllables (`audio/voz/lucas2.wav`, 2026-12-06): while a line types out, play a random syllable every 2-3 letters; shift each word's pitch (±1 semitone, declining over the line, rising on "?"), overlap syllables slightly inside a word and leave ~60 ms between words. Listen in context with `audio/demo-falas.cx.js`. Played by `DialogBox` (client `audio/dialogVoice.ts`); Tio Cedinho speaks on the farm-creation talk, the village's people when talked to (client `VILLAGE_NPC_VOICE`: Dona Cida = `tia` 2 semitones lower, Ana = `tia` 3 semitones higher with faster delivery). Some words are heard as a sound instead (client `SPEECH_SOUNDS`: "Iiirrrí!" plays `cavalo`, "Atchim!" plays `espirro`) | v1 |
| `jingle_nivel` | Level up | v1 |
| `jingle_sitio` | Farm creation (#710): the drawn biome lands, a "tcha-ram" on the viola in G (the entry theme's key), 1.5 s; the theme dips under it and Tio Cedinho speaks after it | v1 |
| `jingle_missao` | Tio Cedinho's order done | v1 |
| `jingle_conserto` | A repair finishes or the village unveils a landmark | v1 |
| `sino` | Restored village bell tower at 05:00 Brasília, only in the village | v1 |
| `jingle_capitulo` | Chapter / story unlock | v1 |

## Movement (`audio/acoes.cx.js`)

| Id | When | Status |
|---|---|---|
| `passo_terra_1..3`, `passo_grama_1..3`, `passo_madeira_1..3`, `passo_pedra_1..3`, `passo_agua_1..3` | Footsteps by ground tile (from the map's ground layer) | v1 |
| `porta_abrir` / `porta_fechar` | House, coop, barn, shop doors (#210) | v1 |
| `bater_porta_1..2` | Knocking on a friend's house door (#210). Play one variant on the first `toc` of `bater`. It includes both knocks, 220 ms apart. | v1 |
| `bau_abrir` / `bau_fechar` | The Baú chest by the house door: heavy lid creak; lid thud on a hollow box (#410) | v1 |
| `porteira` | Farm gate (enter a friend's farm) | v1 |
| `cerca_toc` | A garden fence board lands a cell out when the sign is paid (#139) | v1 |
| `placa_desce` | The trail's biome sign drops on its cords (#337): cord swish, a knock where it stops at 0.4 s, soft cord creaks as it swings | v1, wired with #337 part 4 |
| `placa_sobe` | The biome sign rises away | v1, wired with #337 part 4 |
| `casco_terra_1..3`, `casco_grama_1..3` | One hoof coming down (#888), as each horse's own walk lands it, so a faster horse beats faster: on earth and on grass, short and hollow. `HOOF_SOUND.gain` keeps a ride no louder than the farmer's steps (Lucas 2026-12-29) | v1 |
| `apito` | Guilherme's whistle blown (#888): two short bright notes, played apart as the farmer blows them | v1 |
| `deitar` | Lying down in bed (#210) | v1 |
| `bocejo` | Waking up in bed (#210), on the `bocejo` event of `acordar` | v1 |

## Edit mode (`audio/acoes.cx.js`, #209)

| Id | When | Peak target (`norm`) | Status |
|---|---|---|---|
| `peca_levanta_1..2` | A piece lifts off its spot. A rising wooden knock over a stone scrape, 200 ms. | -12 dBFS | v1 |
| `peca_arrasta_1..3` | The lifted piece snaps to a different cell. One dry, low tick per change, 35 ms. | -26 dBFS | v1 |
| `peca_assenta_1..2` | The check confirms a move. A muted landing with a few grains settling, 350 ms. | -14 dBFS | v1 |

Ten snaps 60 ms apart stay below footsteps (-15 dBFS), including at the slowest pitch variation.
The landing stays below harvest (`colher`, -10 dBFS). Reuse `ui_negado` for a refused spot, `ui_voltar` for X,
`tirar_bolsa` for Colocar and `guardar_bolsa` for Guardar.

## Farm actions (`audio/acoes.cx.js`)

| Id | When | Status |
|---|---|---|
| `enxada_1..3` | Till (hoe) | v1 |
| `plantar_1..2` | Seed in the hole | v1 |
| `regar` | Watering can pour | v1 |
| `colher_1..3` | Harvest a plot (pop out of the soil) | v1 |
| `colher_fruta` | Pick from a fruit tree | v1 |
| `adubar` | Compost/fertiliser | v1 |
| `palha` | Mulch | v1 |
| `praga_catar` | Pick a caterpillar by hand | v1 |
| `borrifar` | Tia Lurdinha's spray | v1 |
| `muda_plantar` | Plant a sapling (trees regrow) | v1 |
| `bicar_1..2` | Hens eating at the coop feeder (#204), at most once every 300 ms across all hens, −14 dBFS | v1 |
| `bica_agua` | Bamboo irrigation at 05:00 (#277), once per watering, SFX −17 dBFS | v1 |
| `moedor` | Grinding corn or grass into feed (#204), two turns per grind, −12 dBFS | v1 |
| `ordenhar_1..2` | Milk hitting the bucket on each `jato` (#238), −17 dBFS | v1 |
| `prensa` | Cheese press at start and when cheese is ready (#246), −12 dBFS | v1 |
| `maioneseira` | Mayonnaise machine as the egg goes in and when the mayonnaise is ready (#955), −12 dBFS | v1 |
| `ovo_pegar`, `mel_colher`, `tosquiar` | Animal produce, including eggs from the coop's nests (#204) | v1 (`ovo_pegar`), later |

## Clearing, mining, workshops (`audio/acoes.cx.js`)

| Id | When | Status |
|---|---|---|
| `machado_1..3` | Axe on a trunk | v1 |
| `arvore_cai` | Tree falls (creak + crash) | v1 |
| `toras_caem` | The felled trunk breaks into logs that land, a few short wooden thuds (~0.4 s; each log then flies to the bag with `item_pegar`) | v1 |
| `toco_arrancar` | Pull a stump | v1 |
| `foice_1..2` | Cut scrub/tall weeds | v1 |
| `foice_zas_1..2` | The foice's slash through the air, at the swing (before `foice_N`) | v1 |
| `galhos` | Pick up twigs | v1 |
| `picareta_1..3` | Pickaxe on rock | v1 |
| `pedra_quebra` | Rock breaks | v1 |
| `carrinho_sai` | The mine cart rolls out (#184): rail clacks speeding up over 400 ms (5 tiles, a joint every 0.35), fading as it leaves | v1 |
| `carrinho_chega` | The cart rolls in: clacks slowing over 400 ms, growing nearer | v1 |
| `carrinho_baque` | The cart stops: an iron tub thud and a chain rattle | v1 |
| `cristal_alto_1..2` | A tall crystal cluster of the deep mine's wall tapped (floors 16-30): one clear glassy strike and a softer answer, ringing in the cave. The client gives each crystal its own note (`CRYSTAL_NOTES`), so keep the root C | v1 |
| `morcego`, `revoada` | A single bat or a colony startled in the deep mine, one pair of squeaks and soft leather wingbeats per event. Peaks at -16 and -14 dBFS. | v1 |
| `cristal_baixo_1..2` | A low cluster tapped: a quick, higher "tlin-tlin" (root G) | v1 |
| `tabuas_rangem` | A step at the boarded mine mouth (#184): the planks knock twice and creak, with `ui_negado` | v1 |
| `martelo_1..2` | Repair, carpentry | v1 |
| `serrote` | Workbench | v1 |
| `bigorna_1..2` | Forge (care action: strike on time); also Dona Cida's tool upgrade beats (#170) and ore going in to smelt (#173), stand-in `picareta` until made on Lucas's Mac | v1 |
| `fole` | Forge bellows; also ore going in to smelt at Dona Cida's (#173, stand-in `foice_zas` until made on Lucas's Mac) | v1 |
| `fogo_loop` | Oven, kiln, forge fire | v1 |
| `monjolo` | Monjolo pounding on each downstroke while milling, on screen (#269) | v1 |
| `oficina_pronta` | Workshop output ready to collect; also the upgraded tool flying to the Bolsa (#170, stand-in `compra`) | v1 |
| `comer` / `cafe` | Eat food / Tio Cedinho's coffee | v1 |
| `morder_1..3` | The one bite of a dish held in the hand (bread, corn cob, cake, baked potato, biscuit), as the teeth close: a crisp crust, a snap and a few crumbs thinning out, under 0.19 s, low-passed so it is never harsh (Lucas 2026-12-29 picked it of four), about −12.5 dBFS | v1 |
| `saborear_1..3` | The one mouthful out of a bowl, a plate or a jar (soup, rice and beans, jam): the lips close and a short warm hum falls, 0.22 s, never a slurp, −13.4 dBFS | v1 |

## Social and stealing (`audio/social.cx.js`)

| Id | When | Status |
|---|---|---|
| `cachorro_late_1..2` | Dog notices a thief (also sends the owner a notification) | v1 |
| `cachorro_rosna` | Dog guarding, thief near | v1 |
| `cachorro_feliz` | Owner/Bom Vizinho friend arrives, treat, affection | v1 |
| `roubo_loop` | The ~3 s steal bar (tense, quiet) | v1 |
| `roubo_ok` | Item stolen | v1 |
| `roubo_pego` | Caught red-handed: thief drops loot | v1 |
| `visita_chega` | A friend enters your farm (the owner's notice, #169; leaving is silent) | v1 |
| `pozinho_vento` | The hands' soft swish as good luck powder is thrown (#359), 170 ms before it leaves them: soft, yet loud enough to be heard over the day music, −14 dBFS | v1 |
| `pozinho_sorte` | Good luck powder leaves the hands over a friend's plant (#359): fairy dust, a quick celesta run up to a bright chord and glass dust falling off it (Lucas 2026-12-29), −11 dBFS | v1 |
| `emote` | Emote/sticker pop | v1 |
| `reacao_oi` | The Oi sticker (#933): a warm two-note call on the plucked string, one on each end of the hand's wave (0.15 and 0.45 s), −13 dBFS | v1 |
| `reacao_valeu` | The Valeu sticker: the heart's "tum-TUM" (0.16 and 0.33 s) under a tender chord, then its next beat alone and faint, −11 dBFS | v1 |
| `reacao_kkk` | The Kkk sticker: a small falling giggle from the village's recorded "a", loud on the sunflower's hops (0.09, 0.36, 0.63 s), −13 dBFS | v1 |
| `reacao_eita` | The Eita sticker: a knock and a spring thrown up (0.05 s), its smaller echo at the second jolt (0.77 s), −13 dBFS | v1 |
| `reacao_festa` | The Festa sticker: the string is drawn, a paper pop at 0.39 s and a smaller one at 0.86 s, bits tinkling after each, −12 dBFS | v1 |
| `espirro` | Patricia sneezes at the village cat (#204), −11 dBFS | v1 |
| `mutirao` | A hand given on a mutirão | v1 |

The `reacao_*` start with their sticker and keep its beat. Everybody near hears them: another player's is fainter with
the distance (`loudnessAt`), as every sound others make.

## Animals (`audio/social.cx.js`)

`galinha_1..2`, `pintinho`, `galo` (dawn), `vaca`, `cabra`, `ovelha`, `gato` (village cat, #232), `cavalo`, `abelhas_loop`: v1 (stylised,
short). The client plays them at random near the animal, never in sync.

## Decoration (`audio/decoracao.cx.js`, #287)

The sounds are exported. Piece interactions, timing and distance belong to #283.
Peaks below are targets in dBFS before encoding.

| Id | Bus | Peak | Trigger |
|---|---|---|---|
| `sino_vento_1..3` | SFX | -11 | Wind chimes on tap or every 20–40 s in the wind nearby. Pick one variant. |
| `radio_viola` | Music | ≤ -2 | A 20 s moda de viola through a pocket radio. Tap to toggle and fade with distance. |
| `pato_1..2` | SFX | -9 | Tap the duck pond for a single or double quack. |
| `viola_ponteio` | SFX | -8 | Tap the viola caipira for a 3 s phrase. |
| `galo_barro` | SFX | -11 | The clay rooster crows at 05:00, softer than the farm rooster. |
| `balanco` | SFX | -11 | A creak while using the hammock, rocking chair or tyre swing. |

## Porch jar (#206)

Stand-ins from other sounds until its own are made (many small wings, a shimmer of fireflies, a finger on the glass).
Pitches and gains are in the client's `JAR_SOUND` and `JAR_LANDING`.

| When | By day | By night |
|---|---|---|
| The jar opens, or is tapped | `sino_vento_1`, high and soft | the same |
| They stir, and close round the farmer | `pena_risca_1` and `_2` in turns, slowed down: a quick flutter | `sino_vento_2`, `sino_vento_3` |
| Each lands on the Nível ring | `xp_ganho`, a climb that always ends on the same note | the same |
| The last one lands | `sino_vento_1` rings on under it | the same |
| The first jar's paper | `selo` | the same |
| The bonus ends and the one by the ring leaves | `pena_risca_1`, slowed down | `sino_vento_1` |

## Fishing minigame, Aim variant (`audio/pesca.cx.js`)

| Id | Step | Status |
|---|---|---|
| `pesca_carregar` | Hold: power bar charging (rising, 1.2 s, stop it on release) | v1 |
| `pesca_lancar` | Release: rod whoosh + line zip | v1 |
| `boia_cai` | Bobber lands (plop) | v1 |
| `boia_belisca` | Fake nibble twitch | v1 |
| `pesca_fisgou` | It sinks with "!": tap now (0.65 s window) | v1 |
| `carretilha_loop` | Fight: reel clicking (rate follows the catch bar) | v1 |
| `linha_tensao_loop` | Ring off the fish: line strains (volume follows the drain) | v1 |
| `peixe_pula` | Dourado dash / jump splash | v1 |
| `peixe_escapou` | Catch bar empty: line snaps | v1 |
| `pesca_pegou` | Fish caught (sardinha, bagre) | v1 |
| `jingle_peixe_grande` | Big fish (dourado, arraia, pirarucu) | v1 |

## Weather (`audio/clima.cx.js`)

Driven by the server's sky over the place (#309, client `audio/WeatherSounds`, levels from `audio/weatherMix`,
tuning `WEATHER_AUDIO`): each loop eases to its level over 3 s; the place's ambience ducks to 40 % under full heavy
rain. Farm and village alike (the roof only on the farm). Weather loops use the ambience bus. Thunder, tree impacts and puddle steps use the effects bus.

| Id | When | Status |
|---|---|---|
| `chuva_fraca_loop` (garoa), `chuva_forte_loop` | Light rain from 0.2 mm/h (full at 1); heavy rain takes over from 2 to 6 mm/h | v1 |
| `chuva_telhado_loop` | Rain on the farmhouse roof: full within 3 tiles of its foot, gone at 6 | v1 |
| `trovao_perto`, `trovao_longe` | After each lightning flash (`Weather.onLightning`), 0.3 to 5 s later by the strike's distance, rain and wind dipping under it. Near (under 1.5 s): both, crack and all. Far: `trovao_longe` under a lowered `trovao_perto` that swells in past its crack (a phone cannot play `trovao_longe` alone, all under 300 Hz) | v1 |
| `vento_fraco_loop`, `vento_forte_loop` | Light wind from 6 km/h (full at 15); strong wind takes over from 20 to 40 km/h | v1 |
| `sapos_loop` | Frogs at night while it rains and up to 2 h after (ambience bus) | v1 |
| `poca_pisar_1..2` | A step on a puddle after rain (farm footsteps) | v1 |
| `arvore_estala` | A tree cracks and groans as it tips (~1.2 s): felled by a storm (#305), at the axe's last blow (over `arvore_cai`), and when a lying storm trunk breaks | v1, wired with #305, the axe's 2026-12-25 |
| `tronco_baque` | A big trunk lands (on the tip's landing): felled by a storm or by the axe | v1, wired with #305, the axe's 2026-12-25 |
| `gotas` (drips after rain) | v1 |
| `geada` (frost morning sparkle), `granizo` | later |

## Ambience beds (`audio/ambiente.cx.js`)

One day bed per biome, one farm night bed, the village by day and by night. Day or night by the Brasília hour
(night 18:00-6:00, shared `isNightHour`), crossfaded 2 s; in debug builds `?hora=` sets the sound too. Each place's
sounds are `PlaceSounds` in the client's `constants/audio.ts`, played by `audio/PlaceSoundscape`.

Beds carry no birds (Lucas 2026-12-10: farm birds too many; softer and sporadic): a call baked into a 24 s loop comes
back every 24 s. Birds, the owl, frogs, hens and a far dog are **far calls** (`canto_*`, -22 to -24 dBFS peak, wet),
played one at a time at a random wait from the place's call set.

| Id | Content | Status |
|---|---|---|
| `amb_rio` | Water flowing, frogs | v2 |
| `estufa` | Greenhouse interior (#276), warm air and quiet drips under farm music, ambience loop −20 dBFS | v1 |
| `amb_mata` | Leaves, cicadas, a woodpecker knock | v2 |
| `amb_serra` | Open wind, a far hawk | v2 |
| `amb_campo` | Cicadas, dry breeze, a seriema-like far call | v2 |
| `amb_noite` | Farm night: low breeze, soft crickets, a few frogs (Lucas: "fazenda viva") | v2 |
| `amb_morro_aves` | Morro by day, birds and a woodpecker in the leaves (−16 dBFS) | v1 |
| `amb_morro_cigarras` | Morro at dusk, cicadas and the first crickets (−18 dBFS) | v1 |
| `amb_morro_grilos` | Morro by night, a cricket chorus (−19 dBFS) | v1 |
| `amb_morro_sapos` | Frogs and water near the western stream at night, by distance (−19 dBFS) | v1 |
| `bilu_estalos` | Bilu's first visible peek on the Morro, including after the rain sketch. Two soft tongue clicks, a breath, then three quicker clicks (SFX, −10 dBFS). | v1 |
| `amb_vila` | Village by day: distant chatter murmur, low street hum | v2 |
| `amb_vila_noite` | Village by night: empty, a breeze, crickets far off (Lucas: "vila vazia") | v1 |

| Far calls (`canto_*`, variants) | Where, how often |
|---|---|
| `canto_passaro_1..6` | Farm by day, one every 15-45 s; village by day with hens, one every 18-50 s |
| `canto_sapo_1..2`, `canto_coruja_1..2` | Farm by night, one every 12-35 s |
| `canto_uivo_1..2` | Owner outside on their farm, full moon, 19:00–05:00 Brasília. A distant howl (-20 dBFS) precedes a crossing. On 35% of other eligible nights, howls alone. Repeats 3–8 min apart. |
| `canto_galinha_1..2` | Village by day |
| `canto_cao_1..2` | Village by night, a far dog every 30-80 s |

## Music (`audio/musica.cx.js`, `audio/caminhos.cx.js`, `audio/mina.cx.js`, `audio/aguas.cx.js`)

Looping, light enough to play for an hour. Brazilian country colours, own melodies.
The outdoor places follow the farm's 06:00/18:00 clock independently of the ambience.
The mine follows depth. Area tracks load on first use and the worker keeps the versioned
AAC for return visits. Only the most recent area track stays decoded between scenes.

| Id | Where | Feel | Status |
|---|---|---|---|
| `tema` | Login (`GameAudio.playAcrossScenes`); fades into the farm's music on the next screen | Viola caipira + flute, warm | v1 |
| `fazenda_dia` | Own farm, day; very soft (`SETUP_MUSIC_SHARE`) on the character and farm creation screens, one play carried into the farm, where it rises | Calm toada, viola + violão, light zabumba | v1 |
| `fazenda_noite` | Farm at night; the creation screens too, as `fazenda_dia` | Slow, music-box/viola harmonics, sparse | v1 |
| `vila_dia` / `vila_noite` | Vila do Sino | Na porta da venda (xote) / Janela acesa (waltz) | v1 |
| `morro_dia` / `morro_noite` | Morro de Todos | Depois da curva (pífano and viola) / Lume no capim (harmonics) | v1 |
| `trilha_dia` / `trilha_noite` | Trilha | Passo de estrada / Só mais um passo (fingerpicked strings) | v1 |
| `rio_dia` / `rio_noite` | Rio da Estrada | Linha solta (viola and pífano) / Luar na linha (fingerpicked in three) | v1 |
| `brejo_dia` / `brejo_noite` | Brejo do Sapo | Pulo de folha (cavaco and woodblock) / Vagalume na taboa (music box and low flute) | v1 |
| `mina_entrada` | Mine 1–15 | À luz do lampião, ponteio and wood | v1 |
| `mina_cristais` | Mine 16–25 | O que a pedra ouviu, quartz with space for wings | v1 |
| `mina_profundezas` | Mine 26+ | O coração do morro, low flute and zabumba | v1 |
| `vila` | Previous village theme, still exported | Lively baião-ish: sanfona, zabumba, triângulo | v1 |
| `pesca` | Fishing at the river | Gentle cavaquinho, flowing | v1 |
| `chuva` | Rainy days (under ambience) | Soft, minor | v1 |
| `festa_colheita` | Festa da Colheita (chapter 5, June event) | Quadrilha/forró, joyful | v1 |
| `jingle_amanhecer` / `jingle_anoitecer` | Day/night turns | Short | v1 |

## Engine

chirp (the `game-audio` skill, `~/.claude/skills/game-audio`, clone of github.com/uilianks/chirp). Changes made for
this game on its local branch `feat/pluck-wave` (not pushed upstream): `wave: "pluck"` (Karplus-Strong string, for
viola/violão/cavaquinho) and `--m4a` output (Safari/iOS before 18.4 cannot decode Ogg Vorbis). Set `CHIRP` to the
`bin/chirp.js` to use another checkout.

Engine ideas not done yet: a bowed/reed model for a truer sanfona; formant filter for animal voices; per-sound
loudness normalisation (LUFS) in `build`.
