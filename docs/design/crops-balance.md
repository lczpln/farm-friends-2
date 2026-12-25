# Crops: real cycles and first balance pass

Status: research + **first-pass proposal** for balance (2026-12-05). Decided so far: XP curve ×8 with rested XP; the beta ladder of 17 crops ends at 5 h 30 (#326; the 18 h cap of the first pass left with the coffee).
Decided: energy costs in section 5 (plant 2, water 1, till 2; Lucas 2026-12-06).
Proposed: daily progression in section 6 (rested XP + curve ×8, gathering, plots and repairs as sinks).
Game numbers for every crop: `crops-game-table.md`. More crops to pick from: `crops-catalogue.md` (107 crops: vegetables, field crops, fruit trees).
Design context: `docs/design/game-design.md` sections 6b (soil), 6c (trees), 6d (crops and pests).

Goal (Lucas): players start with the fastest crops and move to slower, more profitable ones. So the ladder follows
the **real** order from fastest to slowest. Profit per hour rises as crops get slower up to the tomato; after it (#145,
owner 2026-12-12) each new crop gives about 15 % more profit and about 5 % more XP **per planting** than the one before,
so a slower crop pays more per harvest and for time away, and less per hour.

## 1. Real crops, fastest to slowest

Cycle = sowing (or planting the seedling) to first harvest, in Brazil, from the sources in section 5.
Season: **águas** = Oct–Mar (hot, wet), **seca** = Apr–Sep (mild, dry), as felt in Minas Gerais.
Food = the game's soil gauge the crop drains most (folha = N, raiz = P, fruto = K; section 6b).

| # | Crop | Real cycle | Season fit | Water | Sun | Food | Biome fit | Kind | Src |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Rabanete | 25–30 days | both (mild best) | medium | sun | raiz | any | bed | [1] |
| 2 | Alface | 35–45 days | seca (bolts in summer heat) | high | sun / light shade | folha | rio | bed | [2] |
| 3 | Feijão | 65–95 days | both (3 safras: águas, seca, inverno) | medium | sun | gives folha back (fixes N) | campo, any | bed | [3] |
| 4 | Couve | 80 days to first harvest, then picks for months | both (mild best) | high | sun / light shade | folha | rio | bed, multi-pick | [2] |
| 5 | Melancia | 75–86 days | águas (heat) | high | full sun | fruto | campo | bed (runner) | [4] |
| 6 | Cenoura | 85–100 days | seca (cv. Brasília also summer) | medium | sun | raiz | serra, rio | bed | [2] |
| 7 | Amendoim | 90 days after emergence | águas | low (drought tolerant) | full sun | raiz; fixes N | campo | bed | [5] |
| 8 | Girassol | 80–100 days to maturity | late águas (Feb–Mar), into seca | low (drought tolerant) | full sun | fruto | campo | bed | [6] |
| 9 | Milho | 90 days (summer) to 141 days (winter), green corn | águas | medium | full sun | folha (N hungry) | campo | bed | [7] |
| 10 | Abóbora | 90–110 days | águas | medium | sun | fruto | campo, mata edge | bed (runner) | [2] |
| 11 | Batata | 100–110 days | seca / inverno (mild) | medium | sun | raiz | serra | bed | [8] |
| 12 | Tomate | 80–125 days (by cultivar) | seca (less disease) | high, steady | full sun | fruto | serra, campo | bed, staked | [9] |
| 13 | Morango | first fruit 60–80 days after planting seedlings, picks for months | plant Mar–May, harvest seca | high | sun | fruto | serra | bed, multi-pick | [10] |
| 14 | Batata-doce | 130–140 days | águas | low | full sun | raiz | campo | bed | [2] |
| 15 | Mandioca | 6–12 months (mesa/aipim); 12–24 months (indústria) | plant early águas, dig in seca | low | full sun | raiz | campo, any | bed, long | [11] |
| 16 | Cana | 12 months (cana de ano) or ~18 months (cana de ano e meio) | plant águas, cut in seca | medium | full sun | folha + fruto | campo, rio | bed, long, ratoons | [12] |
| 17 | Café | ~2 years to first crop (2-year phenological cycle), then yearly | plant Oct–Nov, pick May–Sep | medium (rain-fed; triggers flowering) | sun, or shade in hot areas | fruto | serra, mata | shrub, perennial | [13] |

**Trees and vines** (design 6c: fruit crops are trees, not plot seeds; they live on tiles and produce by season):

| Crop | Real time to first fruit | Then | Biome fit | Src |
|---|---|---|---|---|
| Uva (vine) | 90–138 days from pruning to harvest | up to 2–2.5 harvests a year in the tropics | serra | [14] |
| Laranja | grafted tree; yields reported 5–7 years after planting, stable at 6–8 years | 2 harvests a year (Feb–Jun, Sep–Dec) | campo, serra | [15] |
| Manga | grafted 3–5 years; from seed 7–10+ years | yearly, águas | campo, rio | [16] |
| Jabuticaba | grafted 2–5 years; from seed 6–10 years | yearly (more with water) | mata | [17] |

## 2. The old game's crops (continuity)

The old game had 20 seeds (`lczpln/farm-friends` `shared/items/data.ts`), from trigo (30 s) to laranja (5 h 20 min).
Proposal for each:

| Old crop | Proposal |
|---|---|
| Milho, Tomate, Batata, Cenoura, Alface, Abóbora, Girassol, Café, Morango, Melancia | **Keep** (in the ladder above) |
| Uva, Laranja | **Tree / vine** (decided in 6c) |
| Maçã, Cereja | Tree in the serra, late content (temperate fruit; weak fit for Minas) |
| Cacau | Mata shade tree, late content (fits shade, weak fit for Minas) |
| Abacaxi | Optional long crop later (12–24 months, campo) |
| Pimenta, Berinjela | Later batch (hot-season fruit crops, ~90–120 days); berinjela [2] |
| Salsa | Becomes "cheiro-verde", a quick herb for recipes (later) |
| Trigo | Drop for now; corn and cassava are the region's grain and flour |

## 3. First-pass game table

**Rules it assumes** (from the design doc): growth runs on real time, only while the plot is wet; a dry plot
pauses (never dies); one full watering lasts 24 h at least and the weather only stretches it, up to 36 h (#302); rain waters every plot. Biome fit and season fit only speed
growth up or slow it down (e.g. ±15–25 %), they never lock a crop.

**How the numbers were made** (`tools/crops/ladder.ts` holds the constants; `pnpm exec tsx tools/crops/table.ts` prints
the table):
- **Time:** real order kept; game times on a ladder of about ×1.5 per step, from 2 min (rabanete) to **5 h 30**
  (algodão; the first pass capped at 18 h with the coffee, which left the beta in #326 and returns at Nível 100). The real cycles (25 days to 2 years) only set the **order**; the game
  times are a design choice so the slowest crop covers a night plus a working day.
- **Profit per plot-hour** grows ×1.12 per step up to the tomato (about 110 → 342 réis/h). After it, seed, price and XP are set by hand (the late-crop rows below): slower = more profit per harvest, less XP per hour. The beta list of #326 (owner 2026-12-16) sets profit per harvest 1,370 (tomato), 1,640, 1,700, 1,770, 1,840, 1,910 (about +4 % a crop after the strawberry), XP per harvest 160 from tomato to cotton (XP per hour falls 40 → 29), and the seed at about 38 % of the harvest's gross value. Cassava (Nível 60), sugarcane (84) and coffee (100) came out of the beta with their workshops: `crops-future.md`. Study 2026-12-16: a player who logs in 3 times a day earns about 27 % more réis per plot per day with the slow crops; heavy players earn more XP with the fast ones.
- **Seed cost** ≈ 60 % of the harvest's profit, so a failed or stolen harvest hurts, but not too much.
- **XP** = 2 × minutes^0.8: XP per hour **falls** with slower crops (90 → 30 per hour): fast crops level you up,
  slow crops pay. The level curve is the old game's (total XP for level L = L³ + 4L) times 8, with rested XP (sections 4 and 6).
- **Waterings** = full waterings needed, from the best case (one watering lasts 36 h) to the worst (24 h, the floor of #302);
  the crop's water need only scales the weather's stretch: thirsty crops keep ×0.5 of it, hardy ones ×1.5.

Prices are base price at quality ★ (stars multiply later). Currency "réis" (provisional name, design 6f).

| Crop | Grow time | Unlock level | Seed | Sell / unit | Units | Profit / harvest | Profit / h | XP | XP / h | Waterings |
|---|---|---|---|---|---|---|---|---|---|---|
| Rabanete | 2 min | 1 | 2 | 2 | 3 | 4 | 120 | 3 | 90 | 1 |
| Alface | 5 min | 1 | 6 | 15 | 1 | 9 | 108 | 7 | 84 | 1 |
| Feijão | 8 min | 2 | 10 | 7 | 4 | 18 | 135 | 11 | 82 | 1 |
| Couve | 12 min | 3 | 15 | 15 | 3 | 30 | 150 | 15 | 75 | 1 |
| Melancia | 20 min | 5 | 30 | 80 | 1 | 50 | 150 | 22 | 66 | 1 |
| Cenoura | 30 min | 7 | 55 | 35 | 4 | 85 | 170 | 30 | 60 | 1 |
| Amendoim | 45 min | 9 | 90 | 50 | 5 | 160 | 213 | 42 | 56 | 1 |
| Girassol | 1 h | 11 | 130 | 350 | 1 | 220 | 220 | 53 | 53 | 1 |
| Milho | 1.5 h | 13 | 220 | 300 | 2 | 380 | 253 | 73 | 49 | 1 |
| Abóbora | 2 h | 15 | 330 | 880 | 1 | 550 | 275 | 92 | 46 | 1 |
| Batata | 3 h | 18 | 560 | 370 | 4 | 920 | 307 | 127 | 42 | 1 |
| Tomate | 4 h | 21 | 830 | 440 | 5 | 1370 | 342 | 160 | 40 | 1 |
| Morango | 4.25 h | 24 | 1000 | 440 | 6 | 1640 | 386 | 160 | 38 | 1 |
| Batata-doce | 4.5 h | 27 | 1060 | 690 | 4 | 1700 | 378 | 160 | 36 | 1 |
| Milho-pipoca | 5 h | 30 | 1080 | 570 | 5 | 1770 | 354 | 160 | 32 | 1 |
| Cebola | 5.25 h | 33 | 1100 | 490 | 6 | 1840 | 350 | 160 | 30 | 1 |
| Algodão | 5.5 h | 36 | 1170 | 770 | 4 | 1910 | 347 | 160 | 29 | 1 |

**Trees** are not on this ladder: they come from the nursery (viveiro repair), take days of real time to the first
fruit (proposed: uva 3 days, jabuticaba 5, laranja 6, manga 7), then give a harvest every 1–2 days in their season,
with no new seed cost. Their value is the long tail, plus wood, shade and rain (6a, 6c).

## 4. Does it work? Simulation

"Profit per hour rises with slower crops" is only half the story: what a player earns is profit **until they come
back**. A 2 h crop planted at 22:30 waits until 7:30 the next day, so for that player it really pays per 9 h. So the
test is: with real schedules, does each player still move up the ladder, and does every crop have its moment?

`pnpm exec tsx tools/crops/sim.ts` runs 90 days for three player types, with the game's own crops, Nível curve
and rested XP (@ff2/shared). Each check-in the player harvests, sells, waters
every plot and replants each empty plot with the crop that pays most per hour until the check-in where they can
harvest it. Growth runs only while wet; the weather draws how long a watering lasts each day (24–36 h, the stretch scaled by the crop's
water need, #302), so a plot waters once a day and only a skipped day pauses it. Plots: 4 at start, +1 every 2 levels, up to 20.

| Player | Check-ins | Last crop unlocked (level 36) after |
|---|---|---|
| Ativo | 3 sessions (7:30, 12:30, 19:30–21:30), every 2 min inside | 24 days |
| Casual | 7:30, 12:30, 19:00, 22:30 | 29–30 days |
| Mínimo | 8:00, 21:00 | 48 days |

What it shows (stable across 5 weather seeds, ±0.5 day):
- **Progression works for all three.** The crops planted move up the ladder level band by band, e.g. casual:
  amendoim/cenoura/melancia (levels 1–10) → abóbora/batata/girassol (11–20) → tomate/batata-doce/morango (21–30)
  → milho-pipoca/cebola/algodão (31–40).
- **Every crop is worth planting for someone.** The schedule picks the crop: the active player uses rabanete and
  couve in short sessions and the 5 h crops overnight; the 2x-a-day player lives on the slow crops. No crop is dead.
  (In the 72 h version with a 5-minute active check, rabanete was dead: a crop shorter than the gap between looks
  is never worth it. The sim caught that.)
- **Leveling speed needed tuning.** With the old game's curve as is, the casual player unlocked everything in
  8 days. ×4 alone gave the times above; ×8 alone about 57 days (casual) and over 90 (mínimo). First decided ×4
  (casual unlocks the last crop in about a month); then **×8 with rested XP** (section 6, Lucas 2026-12-06), which
  gives the times in the table: time away doubles harvest XP until the pool runs out, so the 2-looks player keeps
  their pace and the active player (no time away inside a session) lands about two days later than with ×4.
- `pnpm exec tsx tools/crops/sim.ts --check` asserts the rules (planting climbs the ladder until the last unlock, every
  crop is chosen by some player, all reach the last crop within 90 days); run it after any balance change.

**What it does not prove yet:** money has no sinks in the sim (repairs, tools, food), so the totals only grow;
energy, stealing, quality stars, pests, seasons and biome bonuses are left out; players are perfect planners.
Those come in when the systems exist; the real proof is playtesting with the numbers in `packages/shared`.

## 5. Energy per action

Lucas (2026-12-06): the old costs spend too much. `pnpm exec tsx tools/crops/energy-sim.ts` checks it minute by minute for
7 days: a player who farms **non-stop from 7:00 to 23:00** (sleeps in bed at night) and a casual one (four 10-minute
visits). Energy: bar 100 (+5 every 5 levels up to 150 at Nível 50, then +1 every 5, #408; was +10 until Lucas cut it on 2026-12-11); **regen 0.5 per minute awake and 1 per minute × bed while asleep, at
any hour** (Lucas, 2026-12-06, decided in the prices thread; both players log out in bed). Each cycle costs planting +
one watering per time the plot dries; tilling is paid once when a plot is opened; harvesting is free.

| Costs (plant / water / till) | Full bar runs out after (non-stop) | Day 1 non-stop: time without energy | Day 3 | Casual ever runs out? |
|---|---|---|---|---|
| Old: 6 / 2 / 4 | **10 min** | **99 %** | 96 % | yes, from minute 7 |
| Half: 3 / 1 / 3 | 25 min | 97 % | 66 % | no |
| **Decided: 2 / 1 / 2** | **49 min** | **95 %** | **0 %** | **no** |
| Minimum: 1 / 1 / 1 | 141 min | 60 % | 0 % | no |

**Decided (Lucas, 2026-12-06): plant 2, water 1, till 2.** With the slower awake regen, a full bar lasts about 50 min
of non-stop farming on day 1 (67 min with the ×4 curve: with ×8 the non-stop beginner levels up slower); after that a non-stop beginner farms at the regen pace (or naps). From day 2 the
non-stop player's slow crops need little energy and nobody is blocked; the casual player is never blocked.
(The first version of this table used regen 1/min awake: the bar lasted 115 min and day 1 was 14 % blocked.)
`--check` asserts: casual never runs out, a full bar lasts 45 min to 3 hours non-stop, less spending than the old costs.

What the non-stop player gets (curve ×8 with rested XP): day 1 level 6, about 5,000 réis; day 7 level 20, about
74,000 réis a day, against level 13 and about 9,000 réis a day for the casual player (about 8× the money for about
24× the play time).

**What energy is for, then:** from day 2 the non-stop player plants slow crops and farming uses only 200–400 of the
~960 energy a day brings (480 awake + 480 asleep). The rest is the budget for **cutting, mining and fishing**, which are the real energy
sinks. Starting points until those systems get their own simulation: half the old prices, so small tree 4 (old 8),
big tree 8, rock 4, ore 6, a fishing cast 2 (a lost fish costs nothing, decided), steal 6 (old 12).

**Gain per action.** Gold comes only from selling the harvest, and XP only from harvesting (crop XP), so every action
stays simple. Per energy, slow crops pay far more, in both réis and XP: if energy ever binds, it pushes players up the
ladder, never down. (Proposed costs, typical weather with one watering lasting 24 h, the floor of #302.)

| Crop | Energy per cycle | Réis per energy | XP per energy |
|---|---|---|---|
| Rabanete | 3 | 1 | 1.0 |
| Alface | 3 | 3 | 2.3 |
| Feijão | 3 | 6 | 3.7 |
| Couve | 3 | 10 | 5.0 |
| Melancia | 3 | 17 | 7.3 |
| Cenoura | 3 | 28 | 10.0 |
| Amendoim | 3 | 53 | 14.0 |
| Girassol | 3 | 73 | 17.7 |
| Milho | 3 | 127 | 24.3 |
| Abóbora | 3 | 183 | 30.7 |
| Batata | 3 | 307 | 42.3 |
| Tomate | 3 | 457 | 53.3 |
| Morango | 3 | 773 | 74.0 |
| Batata-doce | 3 | 1167 | 93.0 |
| Mandioca | 3 | 1600 | 111.3 |
| Cana | 3 | 2217 | 128.7 |
| Café | 3 | 3667 | 178.0 |

## 6. Daily progression (farming + gathering + spending)

Lucas (2026-12-06): progress must be smooth and fun; a non-stop player must not be level 100 and rich on day 3.
`pnpm exec tsx tools/crops/economy-sim.ts [days] [biome]` adds to the energy sim: cutting trees, breaking rocks and fishing
(which share the energy bar), new plots and repairs that cost coins, wood and stone, and the village fair. All numbers
here are **proposals** in named constants at the top of the file.

**Gathering (proposal).** Wood and stone are limited by what the farm has and how fast it comes back, not by energy:

| Node | Energy | Gives | Comes back in | Per farm (mata / serra / rio / campo) |
|---|---|---|---|---|
| Small tree | 4 | 3 wood | 3 days (stump resprouts) | 30 / 15 / 10 / 6 |
| Big tree (bronze axe, level 10) | 8 | 10 wood | 7 days | 10 / 5 / 3 / 1 |
| Rock | 4 | 2 stone | 2 days | 10 / 30 / 12 / 15 |
| Fishing cast (rio from day 1, others after the bridge) | 2 | 70 % a fish, 12 réis | — | unlimited |

The fair sells wood (15 réis) and stone (20) up to 40 of each a day, so a biome short of one can still progress alone,
but trading with friends is cheaper.

**Spending (proposal).** A new plot is allowed every 2 levels (the uncle's letter) and costs 40 × 1.45^k coins, 2 wood
and tilling. Eleven repairs in order (poço, cerca, celeiro, ponte, monjolo, forno, casa, estufa, engenho, viveiro, bica)
cost wood and stone, plus coins worth **1.5 days of a casual player's income at that level**, so each one is a goal.

**Rested XP (proposal), the main lever for a fair pace.** Time away from the game, or with the farmer in bed (Lucas
2026-12-25), fills a bonus pool (4 % of the current level's XP per hour, up to one level); while it lasts, harvest XP
counts double. It favours whoever plays less, without taking anything from who plays more, and it fits the bed and the
night. With it, the XP curve goes from ×4 to **×8** so the casual player still gets the last crop in about a month.

| Day | Level (non-stop / casual) | Earned that day (réis) | In pocket (réis) | Pocket in days of income | Plots | Repairs |
|---|---|---|---|---|---|---|
| 1 | 8 / 3 | 11,050 / 277 | 5,782 / 287 | 0.5 / 1.0 | 8 / 5 | 3 / 0 |
| 3 | 13 / 7 | 36,616 / 1,581 | 60,535 / 1,345 | 1.7 / 0.9 | 10 / 7 | 4 / 2 |
| 7 | 19 / 11 | 66,866 / 4,592 | 227,260 / 7,026 | 3.4 / 1.5 | 13 / 9 | 6 / 4 |
| 14 | 27 / 20 | 124,488 / 44,458 | 713,259 / 122,558 | 5.7 / 2.8 | 17 / 14 | 8 / 6 |
| 30 | 40 / 37 | 355,148 / 80,684 | 3,465,372 / 1,400,477 | 9.8 / 17.4 | 20 / 20 | 11 / 11 |

(Mata farm, regen 0.5/min awake and 1/min × mat asleep; the non-stop player naps 10 min in bed when out of energy
with work waiting. The last crop unlocks on day 18 non-stop and day 26 casual with the game's own rules, 2026-12-06; other biomes
within a day of that.)

What it shows:
- **Levels:** without rested XP the non-stop player is 2.6× the casual's level on day 3 (13 vs 5, first run at
  1/min awake); with it, **1.9×** on day 3 (13 vs 7), 1.7× on day 7, 1.4× on day 14, and they meet by day 30. Nobody
  is near level 100: the non-stop player is level 13 on day 3.
- **Money per hour played is about even early:** on day 3 the non-stop player earns ~25× the casual for ~24× the play
  time. From day 14 the casual earns more per hour played (long crops work while they are away), as designed.
- **Wood and stone pace the repairs, not money:** each biome is short of one, which the fair (dear) or friends (cheap)
  cover. In serra the day-3 level ratio is 2.3×, a little above target: tune when biomes get their real numbers.
- **Money still piles up from about day 7** (pocket 4–10 days of income): eleven repairs and plots are not enough
  sink. The missing sinks are systems not designed in numbers yet: tool tiers, beds, animals, recipes, seedlings,
  decoration, Tio Cedinho's fees, and an open-ended one (village restoration donations, design 4). **Priced in
  `economy-balance.md`** (tools, beds, animals, trees, workshops, food, fair, decoration, donations; `spending-sim.ts`). Tried and dropped: a daily
  full-price sales quota per crop barely changed the gap and adds a rule players must learn.

`pnpm exec tsx tools/crops/economy-sim.ts --check` asserts: from day 3 the non-stop player's level is at most 2× the casual's
(days 3, 7, 14, 30, mata), and the casual unlocks the last crop between days 20 and 45.

## 7. Open questions for Lucas

1. **Multi-pick crops** (couve, tomate, morango, café): harvest once and replant (simple, as in the table), or
   regrow after picking (e.g. 3 picks at half the time)? Regrow is more real but needs its own numbers.
2. **XP vs money split** (fast = XP, slow = money): keep it?
3. ~~**Seasons**~~ Decided 2026-12-06, see `crop-seasons.md`: real calendar, each crop's temperature range sets its
   speed per biome and month (never below half), nothing locks or dies; the greenhouse removes it.
4. Biome bonus size (proposed +15 % speed in its biome) and whether it also adds yield or quality.

Next step after Lucas's answers: put the table in `packages/shared` as crop data with a Vitest test for the same
rules as `--check` (profit/h rises along the ladder, XP/h falls, unlock levels ascend).

## 8. Sources

1. Rabanete 25–30 days after sowing (harvest at 28 days in the trial): UFMG, Caderno de Ciências Agrárias,
   https://periodicos.ufmg.br/index.php/ccaufmg/article/download/16063/18763/133520?inline=1
2. Embrapa, *Cultivares Embrapa Hortaliças* (alface BRS Leila 35–45 days; couve Ramoso de Brasília first harvest
   80 days; cenoura Brasília 85–100 days; abóbora Jabras 90–110 days; batata-doce BRS Cotinga 130–140 days;
   berinjela Ciça 60 days after transplant),
   https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/1156800/1/livro-cultivares-embrapa-hortalicas.pdf
3. Embrapa, *Catálogo de cultivares de feijão 2023* (BRS FC104 65 days; FC310 80 days; normal cycle 85–95 days),
   https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/1153237/1/catalogo-CULTIVARES-FEIJAO-web-2023-vr-final.pdf
4. Embrapa, *Recomendação de cultivares de melancia* (harvest 65–74 days after transplant, seedlings 10–12 days
   old: about 75–86 days from sowing),
   https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/1128673/1/Recomendacao-de-cultivares-de-melancia-180.pdf
5. Embrapa Algodão, amendoim BR 1 folder ("ciclo de 90 dias após a emergência"; drought tolerant),
   https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/1027494/1/FolderAmendoimBR1Curvas.pdf
6. Embrapa, girassol BRS 321 / BRS 324 (physiological maturity 80–100 days; tolerant to drought, cold and heat),
   https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/697355/1/ID30683.pdf
7. Embrapa Milho e Sorgo, milho verde (about 90 days in summer, 120 in winter; 91 days for November planting,
   141 for May), https://www.alice.cnptia.embrapa.br/alice/bitstream/doc/487224/1/lvrverde.pdf
8. Embrapa, *Catálogo de variedades de batata BRS* (cycle 100–105 and 110 days),
   https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/1165746/1/CATALOGO-DE-VARIEDADES-DE-BATATA-BRS-BRANCA-WEB.pdf
9. Embrapa, *Coleção de tomates* (cycle 80–125 days across 81 accessions; start/end points not defined),
   https://www.alice.cnptia.embrapa.br/alice/bitstream/doc/1151935/1/LV-Colecao-de-tomates-horta-na-escola.pdf
10. Embrapa, *Plantar morango* (harvest starts about 60–80 days after planting),
    https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/922970/1/PLANTARMorangoed022011.pdf
11. Embrapa Mandioca e Fruticultura, variety folder (mesa 6–12 months; indústria 12–24 months),
    https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/1088896/1/folderVariedadesMandiocaAinfo.pdf
12. NovaCana, aspectos do plantio de cana (cana de 12 meses and de 18 meses),
    https://www.novacana.com/cana/aspectos-plantio-cana-de-acucar
13. Embrapa Café, *Sistemas de produção 1: café* (arabica takes 2 years for its phenological cycle; plant Oct–Nov;
    18–22 °C mean, annual water deficit < 150 mm; shade and irrigation help in hot areas),
    https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/1148365/1/Sistemas-de-Producao-1-Cafe.pdf
14. Embrapa, *Cultivo de fruteiras de clima temperado em regiões subtropicais e tropicais* (grape 90–138 days from
    pruning to harvest; up to 2–2.5 harvests a year),
    https://www.alice.cnptia.embrapa.br/alice/bitstream/doc/1006644/1/Cultivodefruteirasdeclimatemperadoemregioessubtropicaisetropicais2014c.15p.578618.pdf
15. Embrapa, porta-enxertos de laranja (yields 5–7 years after planting; stability at 6–8 years; 2 harvests a year),
    https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/1132438/1/Porta-Enxertos-laranja.Bastos.-BPD-146.2021.pdf
16. Catraca Livre citing Embrapa (mango: grafted 3rd–5th year, seed 7–10+ years),
    https://catracalivre.com.br/noticias/a-mangueira-demora-anos-para-produzir-este-detalhe-no-plantio-pode-explicar/
17. Correio Braziliense (jabuticaba: grafted 2–5 years, seed 6–10 years; full sun or half shade),
    https://www.correiobraziliense.com.br/cbradar/como-garantir-jabuticabeiras-cheias-de-frutos-em-ambientes-pequenos/

Weaker points: season, sun and nutrient columns are general agronomy, not each from a cited source; the tomato
range (9) does not define its start; laranja's first-fruit year is inferred from yield data (15); sources 16–17
are press articles. Checked numbers came from reading the sources above on 2026-12-05.
