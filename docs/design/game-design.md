# farm-friends-2: game design

Status: decisions from the owner's design discussion of 2026-12-05. Items marked *proposed* still need the owner's
ok; everything else is decided. Numbers are first guesses to balance in play tests.

Companion to `docs/plan/rewrite-plan.md` (tech plan). Where they differ, this file wins on gameplay.

## 1. Goals

- **A family game.** Grandparents, parents and kids play together; everything must be learnable by a 40+ player
  who rarely plays games.
- **Less idle, more play.** Real time drives only crop growth and construction timers. Everything else asks for
  the player's hands: walking, fishing, clearing, repairing, helping and stealing.
- **Players need each other.** Each farm is good at some things and poor at others; restoration needs all of them.
- Mechanics from the farm-life genre only. Never copy names, characters, art, maps or UI from Stardew Valley or any
  other game.
- **A new game.** Nothing migrates from the old Farm Friends (overrides the migration note in the rewrite plan).

## 2. Premise

Tio Cedinho worked his land all his life. Tired, he moves to the village and splits his run-down land among his
nephews and nieces: each player inherits one *sítio*. The house is cracked, the well is dry, the fence is down and
the scrub has taken the plots.

Tio Cedinho stays in the village as the story's thread: he hands out daily orders and an old notebook whose loose
pages turn up as the player restores the farm. A light mystery runs under it: why did the village stop holding its
Festa da Colheita? The answer comes in pieces, and the ending is the festival's return (section 7).

Setting: the interior of Minas Gerais, with regional speech ("sô", "uai", "trem bão") as in the old game's lines.

## 3. Biomes

Each new farm gets a **random biome, permanent, chosen at creation**. Biomes can repeat between players (family
included). Each one has plenty of one resource and lacks another; repairs need all four (wood, stone, fish, grain),
so trade is the natural way forward.

*Proposed set:*

| Biome | Advantage | Drawback |
|---|---|---|
| Beira do rio | Fishing in the own yard (small fish, no trip); wet soil, watering cheaper | Little wood; little dry land |
| Mata | Plenty of wood; cocoa and coffee better in the shade | Sun crops grow slower; much scrub to clear before expanding |
| Serra | Plenty of stone; mountain coffee and grape better | Sloped land (fewer plots); water hard (costly well) |
| Campo | Lots of flat land; corn, wheat, sunflower yield more; corral later | Dry; no wood and no fish |

Biomes also shift the weather odds (section 6).

## 4. Restoration loop (the core)

Broken things on the farm unlock systems, instead of plain level gates. Each repair costs materials (wood, stone,
crops, fish) and coins.

- **Simple restorations are instant** (seconds): clearing scrub, rocks and stumps, fixing a fence segment, a
  bench. Clearing opens land for more plots (replaces the old bought "Expandir Fazenda") and gives wood and stone.
- **Big repairs go to Tio Cedinho**: you pay him, he walks to your farm and works there for a real-time duration (house,
  well, bridge, mill). *Proposed:* friends' mutirão help shortens the timer.

*Proposed* repair list and what each unlocks:

| Repair | Unlocks |
|---|---|
| Clear scrub / rocks / stumps | More plots, wood, stone |
| Well | Watering near the plots |
| Fence + doghouse | The dog arrives (guards against theft) |
| Barn (paiol) | Bigger inventory |
| River bridge | Fishing with Ana |
| Monjolo + wood oven | Processing (fubá, flour, roasted coffee, sweets), worth more at the fair |
| Greenhouse | Planting against the weather |
| House rooms | Comfort bonuses (energy, storage), notebook pages |

## 5. Daily loop

- **Morning:** Tio Cedinho's order of the day; plant the long crops; water (rain may do it).
- **During the day:** short sessions: harvest the quick crops, clear and repair, cut wood, visit friends (help or
  steal), buy at the fair.
- **Night** (energy regenerates faster, as in the old game): fishing, group boat, mutirão, the fair.

Watering is **required** for crops to grow; rain waters every plot, drought asks for more water (section 6a).

## 6. Social: needing each other

- **Visit and live presence:** one Colyseus room per farm; owner and visitors see each other (rewrite plan).
- **Stealing from friends.** Both players must be level 8 or above. Stand still for 3 seconds to take the
  whole harvest of one ripe plot in the garden or greenhouse, including single-unit crops. The game uses the
  owner's harvest roll and clears the plant, leaving the tilled soil and its water. Neither player receives XP.
  The thief must have room for the full yield at any quality. Each successful plot counts once toward the
  daily limits of five taken per thief and three lost per owner, shared across visitors. They reset at midnight
  in Brasília. Danilo reports the quantities taken while the owner was away.
- **Caught red-handed.** The dog barks to alert the owner. Moving or leaving interrupts the progress bar.
  Catching the thief during the bar interrupts the attempt. After a theft, the owner can retrieve the latest
  full harvest until the thief leaves. If the owner's bag is full, nothing transfers and they can try again.
  A catch blocks new attempts at that farm until midnight in Brasília. Stolen produce occupies bag space but
  stays locked through reconnects until the thief exits. Earlier harvests remain with the thief.
  *Future idea:* playful, non-violent scare tools (water bucket, broom, throwing an overripe tomato, a good use for
  spoiled produce): a hit makes the thief drop items on the ground and slows them; no health or damage; usable only
  on a player who is stealing right now, never on ordinary visitors.
- **Help:** on a friend's farm you can water, scare off pests, or give a hand in a mutirão. Help costs your energy and
  raises your reputation.
- **Mutirão:** *proposed:* big repairs accept one hand per friend per day; each hand shortens the work.
- **Player market and request board** in the village: *proposed* async stalls with a fee and a price band to avoid
  abuse; "I need 20 corn" requests that anyone can fill.
- **Village fair (NPC):** a stall in the village centre with **new items every day** (rare seeds, repair parts,
  bait). This is what a solo player leans on; there is no bot neighbour.
- **Village restoration (whole server):** *proposed:* everyone donates to rebuild the square and the bandstand;
  when it completes, the Festa da Colheita returns as an event.
- **World and travel (decided):** every farm has a fixed **in-game** coordinate (a simulated "lat/long" on the game world map, never the
  player's real location) in the world database, inside
  their biome's block of the world map; weather, deforestation and geology use it (the physical world).
  **The owner's drawn map is the game world** (2026-12-16, #299; shared `world/`): the four biome blocks stand in
  one column on the west, north to south serra, campo, rio, mata; the village is in the middle (its point is the
  centre of cell (14, 9), 72.5 km east and 47.5 km south of the north-west corner); a stream runs north-south east
  of the village, crossed by a bridge to the Morro de todos, the shared forest strip; the sea is about 50 km east
  of the forest (the grid's east edge). A new farm takes the free point of its biome's block nearest the block's
  centre, at least 1 km from every other farm, so friends of one biome are neighbours. Leaving the farm, the
  player sees a map built for them: **friends appear as neighbours along the road**, same-biome friends closest,
  friends of other biomes farther (a longer trip, where the horse helps); trip length follows the real distance
  between coordinates. The village is the hub, the same distance from everyone.
- **No separate "family" group (decided): everyone is a friend.** Friends join by an invite link (shareable on
  WhatsApp) that makes them friends at once.

### Reputation: one bar

- One bar from **Malandro (-100)** to **Gente Boa (+100)**, everyone starts at **0**.
- Points (decided 2026-12-22, #646): gift +1 per friend per day, tree on the Morro planted +2, felled -1 and its stump
  pulled -1 more, whoever felled it (decided 2026-12-27: a stump left alone is the tree again, a pulled one is not), theft -3
  once the thief leaves with it, help on a friend's build +2, village order +2. Being stolen from, donations, trade and
  the farm's own trees do not move it.
- It drifts to zero at midnight (decided 2026-12-23): 2 points up to 30, 5 at 70, 10 at 100, a straight line between.
- **Both sides have perks**, growing with the bar: Gente Boa up to 10% off shop goods and +10% on village orders;
  Malandro a theft bar down to 1 s and the village stall paying 65% instead of 50% (rounded once, on the whole sale). The dog's perks wait for #192.
- Titles (decided 2026-12-23): Neutro to ±9, Malandro / Gente Boa from 10, Rei dos Ladrões / Coração de Ouro from 90.
- Only the player sees it, in the Profile; the gate's plaque comes later with its own design.

## 6a. Weather: a physical simulation

Decided: weather is **simulated, not scripted**. No rain table, no forecast schedule: rain emerges from
temperature, humidity, condensation and wind. Everything starts neutral and settles by itself, like a real biome.

Prototype (one simulated year, deforestation slider, instrument readings per day):
[Protótipo de clima](https://claude.ai/artifact/P3ww6FQU4mrJTpcWXcTUGE), source `docs/design/prototypes/clima.html`.

- **World grid (decided):** the world is a grid of 32 x 20 sky cells of 5 km (160 x 100 km); `WorldPoint` is in km
  from the north-west corner. The owner's drawn layout (#299, `packages/shared/src/world/worldConstants.ts`) gives
  each cell its place (biome block, village, stream, Morro de todos, open campo), biome, elevation (serra 0.3),
  water and starting tree cover `f0`; the serra is a low hill, so it throws no rain shadow on the blocks below.
  A new farm gets the free point nearest its biome block's centre, so farms of a biome sit near each other. Each
  cell computes evaporation from what is inside it (trees, water, wet plots, bare soil). Stepped on the server
  (1 min); a pure function `stepWeather(state, dt)` in `packages/shared` with tests.
- **Two air layers** (ground and aloft). Clouds form only when air rises and cools to its dew point; cloud base
  height comes from the spread (about 125 m per degree between temperature and dew point), so low cloud and fog
  differ from high cloud. Air rises from afternoon heat (stronger over forest, which transpires), mountains (wind
  forced up the serra) and fronts. Rain falling through dry air partly evaporates before reaching the ground.
- **Moisture comes from the east (sea side)** on the prevailing wind; forests recycle it, so land downwind of a
  forest gets that rain. **Cold fronts are moving objects**: a wavy line born in the south-west that crosses the
  map, weakens as it travels, cools the air behind it and turns the wind to the south; more frequent in winter.
- **Wind per cell:** prevailing wind, bent around the serra and drawn from cold to warm cells (breezes); clouds
  travel on the faster wind aloft. Map prototype: [Mapa do clima](https://claude.ai/artifact/4F2iMFNcQcocnZ7kkKgXUY), source
  `docs/design/prototypes/clima-mapa.html`.
- **Temperature:** sun by real Brasília hour and real season (southern hemisphere calendar); cooling at night;
  clouds keep heat in at night and block it by day; altitude makes the serra colder.
- **Humidity:** evaporation from water (river), transpiration from trees (forest), wet soil and wet plots; moister
  outside air in the wet season (Oct-Mar), dry air in the dry season (Apr-Sep).
- **Condensation:** above 100 % relative humidity vapour becomes cloud; at night near the ground it becomes dew
  (a little water on the plots) or fog.
- **Rain:** clouds past a threshold rain; rain wets the soil and cools the air. Mountains lift air (more rain in
  the serra).
- **Frost:** clear night at or below 1 °C (serra in winter); unprotected crops suffer, the greenhouse protects.
- **Wind:** air moves from the colder cell to the warmer one, carrying humidity and clouds, so rain fronts travel
  between biomes.
- **Players shape it:** cutting many trees in the forest lowers transpiration and rain; replanting restores it.
  Lots of watering adds a little local humidity.
- **In the game:** thermometer, hygrometer, rain gauge and barometer are repairs/items on the farm, and a station
  in the village square. Tio Cedinho's "forecast" is a guess from the instruments and can be wrong.
- **Guardrails:** model constants are tuned by simulating years offline and checking rain days per season, the
  longest dry spell and frost nights per biome (target: summer rain on about half the days, a dry winter, no dry
  spell much past two months). **The approved sky (owner, 2026-12-16, #301):** the drawn map of #299 (blocks serra,
  campo, rio, mata from north to south, the village in the middle, the stream and the Morro de todos east of it), the
  adjusted sky (summer highs near 34 °C, more sea moisture), fronts mostly in summer reaching far north, rain by
  condensation and trees acting through physics only; the owner kept it for the beta ("Acho que tá legal"), and the
  stronger afternoon storm (`ws`) is after the beta. Measured by `weatherYear.test.ts` (5 seeds, one spin-up year;
  a day with rain is over 1 mm), mean of the seeds: yearly rain serra 2,366 mm, campo 1,046, rio 1,308, mata 1,511
  (the #301 table, seeds 1 to 3: 2,263 / 1,040 / 1,294 / 1,505); days with rain in summer / winter serra 77 / 19 %,
  campo 57 / 13 %, rio 62 / 15 %, mata 55 / 16 %; campo months under 60 mm May, June, July, August and September
  (5 months), December 163 mm and January 192 mm; summer mean high campo 29.6 °C, rio 28.5, mata 27.8, serra 27.4
  (2.2 cooler than campo), hottest day 34.2 °C in the campo; winter mean lows 11.9 to 12.1 °C in the lowlands; longest
  dry spell 42 days. The old goals of a winter under 15 % rain days everywhere, frost nights in the serra and dew on
  10 to 50 % of nights were dropped: the approved sky has 16 to 19 % winter rain days in mata and serra, no frost
  (the serra is a low hill) and dew most nights. Trees (`weatherTrees.test.ts`, from the physics only): the Morro cut
  to 0.03 cover costs every biome 3 to 20 % of its yearly rain and rain hours, no trees anywhere costs 15 to 45 % of
  the rain hours, and campo farm cover 0.6 gives the campo more rain than 0.15.
- **How the rain comes over the year** (#403, same 5 seeds; no weather constant changed). A rain is every hour of
  0.1 mm or more with gaps of up to 1 h; it is a front's when a front stood over at least half of its wet hours. Summer
  heat storms last 3 to 5 h (median per biome) and 63 to 70 % start between 12 h and 20 h; front rains last 14 to 15 h
  (median); a summer rain takes from 1 h to over 12 h. Winter rains of 6 h or more come with a front in 81 % (serra)
  to 99 % (campo) of cases. A rainy summer day brings 9.4 mm in the campo, 10.3 in the rio and 13 in the mata. Over
  the year no plot dries before 24 h or stays wet past 36 h after its last fill, and every rain waters every plot.
  **Owner, 2026-12-23: keep the sky as it is**, so the checks hold what it does: storm days a month in summer serra 19.5,
  campo 12.9, rio 13.9, mata 12.3 (all weak, never over 4 mm/h), in winter serra 1.8 and under 1 elsewhere; fog lasts
  the night (at least 95 % of it between 18 h and 7 h): serra 7 h a night, mata 4.3, rio 3.4, campo 2.
- Trees regrow by themselves after cutting (decided; details with soil).
- A dry plot **pauses** growth instead of killing the crop (decided). *Proposed:* a late repair (well channel /
  bica) waters a group of plots by itself.
- **How long a plot stays wet** (decided) comes from the same systems, no fixed timer:
  drying rate = evaporation demand of its weather cell (temperature, sun, wind, dry air) x soil retention
  (organic matter, texture) x cover (mulch, shade). Soil texture by biome: rio clay/silt holds water longest, mata
  humus holds well, serra thin stony soil drains fast, campo sandy acidic soil dries fastest. Rain fills the plot,
  dew adds a little, night dries slowly. Guardrail: one full watering lasts between about 6 h (hot dry afternoon
  in the campo) and 36 h (cool cloudy day in the rio), so watering once or twice a day keeps crops growing and
  nobody has to log in every hour. Mulch (palha) and organic matter are the player's levers.

### Weather tuning backlog (do when the game map exists)

The model is parked at prototype v3. Before shipping it, tune it on the real game map:

1. **Real map first:** run the model on the game's real world grid (biome shapes and sizes, river course, farm
   coordinates, cell size in km). Today's numbers come from a made-up 32 x 20 map.
2. **Constants to a config file** in `packages/shared`, and a Vitest check that simulates a year over several
   seeds (only seed 3 was checked so far) and asserts per-biome bounds.
3. **Targets for that check:**
   - summer rain on 50-70 % of days; mata today 80 %, lower it to about 65 %;
   - winter rain on 5-15 % of days (today 15-32 %, too wet);
   - longest dry spell at most about 60 days (campo today about 70);
   - serra 8-15 frost nights (today 3): colder clear winter nights;
   - dew on 10-50 % of nights in every biome; fog mostly at dawn in valleys and river;
   - cutting the whole forest: mata -25 to -30 % rain, downwind neighbours about -10 %.
4. **Fixed step:** the prototype was tuned with a 1 h step; the server steps every minute, so retune or sub-step
   at 1 h and interpolate for display.
5. **Player effects:** watering adds local humidity; tree regrowth speed comes from the soil model (section 6b).
6. **Readability:** the in-game instruments and Tio Cedinho's forecast read the same model, so check that a
   player can learn the signs (humidity rising + hot morning means afternoon rain).

## 6b. Soil and underground

Same idea as weather: data that changes by itself, but the player **tends** the soil (the craft layer) while the
weather is only influenced.

Decided: **soil data per map tile** (a plot is a tile; the land around it has data too), shown as three gauges:
water, plant food ("folha", "raiz", "fruto") and soil life (organic matter + acidity); the real numbers stay
underneath. Plants show symptoms the player learns to read (yellow leaves = lacks "folha", small fruit = lacks
"fruto", moss = acidic); a soil probe (Tia Lurdinha) gives numbers. Soil visibly climbs from "terra cansada" (grey,
cracked) to "terra boa" to "terra preta" (dark, earthworms): restoring the soil is restoring the farm. Neighbour
effects: heavy rain washes nutrients from bare slopes into the tiles below; trees on borders stop erosion; beans
next to corn feed it; a compost bin turns leftovers and manure into fertiliser.

Details below are *proposed:*

- **Per plot:** nutrients N, P, K (shown in game as "folha", "raiz", "fruto"), organic matter, acidity (pH) and
  moisture (from weather and watering).
- Each crop consumes its own nutrients: planting the same crop again and again drains the plot, so crop rotation
  emerges. Beans give nitrogen back (the resting crop).
- Compost (crop leftovers), manure (corral), ash and charcoal raise nutrients; ground limestone corrects acidity
  (the campo/cerrado is acidic).
- **Erosion:** heavy rain on bare soil washes nutrients; deforested land erodes more.
- Harvest quality (the old 4 tiers) comes from soil balance instead of fertiliser weights; fertilisers become real
  nutrients.
- **Resources rule (decided): everyone has a little of everything, each biome leans to something.** Three tiers:
  basics (stone, clay, wood, water) on every farm, enough to start and progress slowly alone; middle (iron,
  limestone, quartz, big fish, charcoal) mostly where the biome leans, scarce elsewhere; rare (gold) only in
  spots. Alone you can do everything basic, slowly; trading makes it faster; rare things need trade or the fair.
- **Geology layer (decided):** deposits come from a geology layer on the world grid (veins and beds cross biome
  borders); the biome only sets the odds. Rock deposits run out; river sediment (sand, clay, fine gold) is
  renewed by heavy rain and floods and piles up in river bends. Two depths: shallow (pickaxe) and deep (repaired
  mine + forge tools). Surface signs (rusty stones, quartz glints, red earth) hint at what is below; erosion of
  bare land exposes stones over time.
- **Deposits per biome (tendencies):** serra iron, limestone, quartz, rare gold (Tio Cedinho's old collapsed mine is a repair and
  a story chapter); rio sand, clay, gravel and gold panning (a possible minigame); campo good clay (bricks, roof
  tiles) and limestone; mata almost no ore but wood for the charcoal kiln.
- **Chains:** the forge needs iron (serra) and charcoal (mata) for tools and repair parts; roofs need clay (campo
  or rio). Deposits deplete slowly: exploit or preserve.

## 6c. Trees

- **A tree is a living entity on a tile** with a real-time life cycle (weeks): seed, sapling, young, adult, old,
  falls. Growth speed comes from the tile's soil (water, food, life) and the weather cell. An old tree that falls
  gives a lot of wood and leaves a clearing that closes again.
- **Natural regrowth:** adult trees drop seeds on neighbour tiles (never on plots or paths). Selective cutting
  recovers fast; clear-cutting recovers slowly, from the edges in. A stump resprouts unless it is pulled out
  (more wood, no regrowth): the player's choice.
- **Species by biome** (own names, Brazilian): mata ipê, jatobá, angico; serra araucária; campo pequizeiro and
  twisted cerrado trees; rio ingá. Each wood has its use (firewood, planks, charcoal).
- **Fruit trees (decided):** the old game's fruits (apple, cherry, orange, grape) become trees or vines that
  produce by season, plus native ones (mango, jabuticaba). They are no longer plot seeds.
- **Trees touch everything:** leaf litter feeds soil life, roots stop erosion, shade keeps moisture but slows sun
  crops beside it, transpiration feeds rain (section 6a).
- **Nursery (viveiro)** converts a fruit into a sapling in six hours after the level 33 repair. See [orchard rules](frutiferas.md).

## 6d. Crops and pests

- **Each crop has a sheet** (real cycles and the first balance pass: `crops-balance.md`): water need, temperature range (its season: wet or dry), food profile (folha, raiz,
  fruto), sun or shade, growth time. Growth runs only while the plot is wet and runs faster when the rest fits.
  Off-season crops grow slowly; the greenhouse fixes that. Seasons in detail (decided 2026-12-06): `crop-seasons.md`.
- **Visible stages:** seed, sprout, growing, flowering, ready. After ready, quality drops slowly if not harvested
  (a window for stealing and a reason to come back).
- **Quality (stars)** comes from balanced soil, steady water and no pests.
- **Pests emerge from conditions:** caterpillars (humid heat, many plots of one crop together), aphids (hot
  drought), fungus (too much rain, waterlogged soil with little life), leaf-cutter ants (at night, near
  deforested land), birds (ripe grain and fruit). Untreated, a pest spreads to neighbour plots of the same crop.
- **Pests only slow growth and lower quality and yield; they never kill a crop (decided).**
- **Pests stay on their own farm (decided):** they do not cross to a neighbour's farm; cross-farm effects already
  come from weather and erosion.
- **Control:** by hand (a quick tap to pick caterpillars); natural (chickens eat caterpillars, sunflowers and
  flowers bring ladybirds, mixed crops reduce pests, scarecrow for birds); Tia Lurdinha's spray (fast, but overuse
  lowers soil life); friends and family can help pick pests and gain reputation.

## 6e. Workshops, crafting and repairs

- **Workshops are repairs of the uncle's farm.** Restore one first, then it turns resources into goods in real
  time, like a plot (load, wait, collect). Chains stay short (3 steps at most).
- **Workshops and chains:**
  - Workbench (carpentry): wood to planks, handles, crates.
  - Charcoal kiln: wood to charcoal (about a day); the forest's strength.
  - Forge: iron ore + charcoal to iron bars; bars to nails, hinges, buckets, tools.
  - Pottery + oven: clay to bricks and roof tiles (burns firewood).
  - Oven: limestone to lime; lime + sand to mortar; quartz to glass (greenhouse, lamps); roasted coffee; bread and
    food.
  - Monjolo: corn to fubá; limestone to ground limestone (soil acidity fix).
  - Sugar mill and flour house: **new crops sugarcane and cassava (decided)** to rapadura and farinha.
  - Later, with animals: milk to queijo minas.
- **Repairs need parts that cross biomes:** well = stone + mortar + iron bucket; roof = tiles (clay) + planks;
  bridge = planks + nails (iron + charcoal) + stone; greenhouse = glass (quartz) + planks. Small repairs are instant,
  big ones are Tio Cedinho's with a timer (section 4).
- **Optional care action** at each workshop (strike the iron on time, keep the kiln's fire, pound with the monjolo's
  rhythm) raises quality; never required, so nobody is excluded.
- **Tools have no durability (decided); they improve by tiers** (iron at the start, then bronze, prata, ouro; Lucas 2026-12-11). Tiers gate content: better
  axes fell bigger and harder trees, better pickaxes reach better ores and the deep layer.
- **Social:** parts are trade items at the fair and on the request board ("need 40 tiles"). A player can open a
  workshop to family and friends: they bring the fuel, the owner gets a small fee and reputation; the best forge
  of a region becomes the group's blacksmith. Fuel (firewood, charcoal) is the big wood sink, tied to trees and
  deforestation.
- **Village blacksmith (decided 2026-12-07): Dona Cida**, who took over her father's forge. Tools are crafted to
  order at her anvil, at a high price for players without a forge (`village.md` section 7).

## 6f. Economy

Prices of everything beyond crops (proposal): `economy-balance.md`.

- **Currency: "réis"** (working name, decided). *Brainstorm note:* revisit the name with alternatives (tostão,
  pataca, cruzado...) when the economy is implemented.
- **Fixed, clear prices (decided):** each item has one price at Tia Lurdinha's shop, changed only by quality
  (stars, x1 / 1.25 / 1.75 / 2.5 as in the old game). No supply-driven quotation going up and down: too complex for
  older players. **Players never sell to NPCs (decided 2026-12-07):** the farm's shipping box buys everything at
  that price, paid at midnight, so nobody is stuck with goods (`village.md` section 5).
- **Demand only adds bonuses, never losses:** Tia Lurdinha's "Procura-se" missions (`village.md` section 6), Tio Cedinho's orders and the village project pay above shop price, festivals (corn and peanuts at
  Festa Junina), off-season goods (greenhouse) and processed goods are worth more than raw.
- **Money in:** the shipping box, orders, Procura-se missions, village project rewards.
- **Money out (sinks):** seeds and saplings, Tio Cedinho's labour, the blacksmith, NPC fair items, market fee, repairs
  (parts + coins), later decoration (the biggest sink).
- **Between players:**
  - **Direct trade, face to face (decided):** both in the same farm room, each puts items in, both confirm. No fee.
  - **Stalls at the village market (decided):** async sales, a 5-10 % fee (a sink), price limited to between half
    and double the shop price; stall slots grow with repairs/upgrades.
  - **Request board:** "need 40 roof tiles, paying X"; the payment is held until someone delivers.
  - **Anti-abuse:** daily gift cap, new accounts cannot trade for a few days (stops funnelling from alt accounts).
- One market per server for now; regional markets only if the map grows.

## 6g. Energy, sleep and food

- **Energy bar (100) regenerates in real time at the same rate day and night (decided).** The old night bonus
  and the old -25 % night action discount are removed: the night is special for real reasons (night fish, dew,
  frost, stars), not for energy.
- **Only work costs energy:** tilling, planting, watering (little), cutting, mining, casting, the workshop care
  action. Walking, talking, trading, selling and visiting are free; harvesting stays free. Better tool tiers cost
  less energy; big trees and hard ore cost more.
- **Sleep (decided):** lying in bed recovers faster, and the bed sets how much (decided: modest tiers, e.g. mat
  1.1x, wooden bed 1.3x, good bed 1.6x, best bed 2x; numbers to balance). Logging out in bed leaves the character
  asleep and recovering at that rate while offline; logging out elsewhere recovers at the normal rate. Waking is
  instant on login; sleep is never forced. Beds come from house repairs and crafting, each tier sleeping better; a hammock on the porch gives a small nap. A sleeping owner is visible to visitors (lights
  off), which makes night stealing and the dog matter.
- **Food:** raw produce restores a little, cooked food from the oven much more. Minas dishes that cross biomes
  (pão de queijo, feijão tropeiro, café com rapadura, pamonha, doce de leite). A warm meal before bed can give a
  "good sleep" bonus.
- **"Satisfied" cap (decided):** eating is capped every few hours (a simple icon, no hunger bar) so energy cannot
  be bought without limit.
- **Max energy grows with level (decided):** every X levels the character gains stamina (experience). The house
  does not raise max energy; it improves how fast you recover while sleeping (bed tiers). Replaces the old bought
  "Aumentar Energia" upgrade.
- **Social:** the daily check-in becomes a coffee at Tio Cedinho's (energy + village gossip with weather, order and
  story hints); a big pot lets visitors eat at your table.

## 6h. Animals

- **Chicken:** eggs daily; free in the yard, eats caterpillars (pest control); light manure.
- **Cow:** milk (queijo minas, doce de leite) and strong manure for the soil; needs pasture (campo tendency).
- **Goat:** the serra's animal; milk, and it eats scrub (helps clear land).
- **Sheep (decided):** wool, best in the cold serra; wool becomes cloth, blankets and mattresses (better beds).
- **Bees:** honey; pollinate fruit trees and sunflowers nearby so they yield more; strongest near forest.
- **Horses (#888):** the player rides faster. Guilherme sells four in Vila do Sino, ready to ride and already named; one is
  out at a time and waits where the player got off. No cart, no feed.
- **Cat:** keeps rats away from the barn (rats show up when the barn is full and neglected).
- **Dog:** the guard (below).
- **Care, systemic:** water (trough fed by the well, or the river); food from **pasture, a living tile** that grows
  with rain and good soil (overgrazing wears it and the soil) or feed (corn, fubá); **hay** made at home (cut
  grass dried in sun and wind, spoiled by rain if left out, stored in the barn) or bought at the shop at a higher
  price, so dry winters and pasture-poor biomes can plan; shelter (henhouse, corral: repairs); affection (daily
  care raises mood, which raises quality).
- **No slaughter, no meat (decided):** animals only produce (eggs, milk, honey, wool).
- **Neglected animals only stop producing (decided):** they never die or fall seriously ill.
- **Offspring** come with good care, to grow the herd or give to family.
- **Dog:** needs food, treats and affection; care and training raise its alert level. It patrols while the owner
  sleeps or is away and scares thieves; it lets Bom Vizinho friends pass. The old game's treats return as
  training food.
- **Animal produce can be stolen too (decided)**, like ripe crops. **Open:** a balancing round for stealing so a
  thief cannot sweep a whole farm (caps per visit, per day, per victim; what the dog and the owner's presence
  change).

## 7. Story and progression (decided)

**The mystery and its answer.** Years ago, to feed the forge and the serra mine, Tio Cedinho and others cut the
forest on the hill for charcoal. What our weather model simulates followed: less rain, erosion silting the river,
the fish gone, the mine collapsed, bad harvests, people leaving. The bad years divided the village. No one singles out the uncle for blame.
With no harvest and a divided village, the Festa da Colheita ended. The uncle carries that guilt; that is why he
hands his land to his nephews and nieces. No villain, only people who got it wrong. Theme: **"a terra cuida de
quem cuida dela"**. The mechanics tell the story: replanting really brings the rain back in the simulation.

**Chapters (the acts, with the story on top):**
1. **Chegada:** clear the land, fix the well. First notebook page: "the well dried the year we cut the hill".
2. **Pôr de pé:** fence, barn, the dog (a pup of Tio Cedinho's dog); pages about the old village and the festival.
3. **O rio:** Ana, Tio Cedinho's niece and the player's cousin, learned to fish in this river as a child.
   She stayed in the village and traveled to tournaments when the river silted up and the fish disappeared.
   She wants the fish back and holds no grudge against her uncle. She talks about fishing and her cats
   Pancho, Pantufa and Pandora. She claims she won a fishing prize with a pintado. The village has its
   doubts because the same fish gets longer every time she tells the story.
   Repairing the bridge opens the public river and her fishing lesson.
4. **Engenho e mina:** workshops and the collapsed mine; the notebook reveals the uncle's guilt. The player's
   choice: charcoal the old way (fast, deforests) or managed (slower, replants). Both work, with real
   consequences in the weather.
5. **A vila (collective, per map region):** players of a region replant the hill and rebuild the bandstand. When
   the region's rain returns (measured by the weather model) and the work is done, the Festa da Colheita returns.
   Ana opens its first fishing contest on the restored river.

The story is the same for everyone; choices change the path, not the ending.

**Delivery, short for all ages:** notebook pages found while repairing, the daily coffee with Tio Cedinho (gossip
and hints), short regional NPC lines (no long cutscenes), the uncle's orders as daily goals.

**What unlocks what (decided): unlocks come with level, delivered in person.** Reaching a level makes an NPC
send a letter (farm mailbox) or walk to your farm for a short dialogue, and in it you learn or unlock something
(a genre mechanic; our own NPCs, letters and lines). The level opens the door; the physical step still happens in
the world: e.g. at level N Ana visits about the broken bridge. Repairing it opens the public river. Levels also
unlock seeds, tool tiers and max energy; chapters unlock places and NPCs. Crop XP as in the old game.
**Each NPC delivers its own system (decided; no mayor, Tio Cedinho is the informal one):** (Tio Cedinho: story, general unlocks, workshops and big repairs; Ana: river, fishing and fishing shop; Tia
Lurdinha: shop, fair, recipes; the blacksmith: tools).

**Open ends for future seasons (decided: the story must leave room to continue).** The story is built in
seasons; chapter 5 closes the first one and leaves hooks, for example:
- the notebook's last page is torn out: someone kept it;
- the uncle mentions a sibling who left for the city/coast long ago and never wrote back;
- the collapsed deep gallery of the mine shows something old behind the rubble;
- Ana says the river is still weak: its spring (nascente) is beyond the serra, in a region no one visits;
- a stranger arrives at the Festa with a letter from another village that also stopped its festival.
After chapter 5 the Festa becomes a yearly event on the real calendar (June), with new collective works (chapel,
school) and seasonal festivals between story seasons.

## 8. Fishing: live minigame (rhythm)

Replaces the old automatic expeditions. Prototype:
[Protótipo de pesca](https://claude.ai/artifact/GDRtCQvYwv4y5j2BJj4qk5)
(source: `docs/design/prototypes/pesca.html`, open it in a browser).

Decided: **the Aim variant, at the prototype's Normal difficulty**, balanced later in play tests. Changed
(Lucas, 2026-12-07): **the rhythm variant (C)**, where a fish's stars make the beat change suddenly and less
predictably; see `fishing-balance.md` section "Minigame: rhythm". The Aim description below is kept as history.

1. **Cast:** hold to charge a power bar, release. Farther casts reach bigger fish.
2. **Wait and bite:** the bobber twitches (fake nibbles); when it sinks with a "!", tap within the window
   (0.65 s on Normal).
3. **Fight (aim):** drag a ring along a track and keep it over the fish. On the fish the catch bar fills; off it,
   the bar drains; empty means the fish escapes. Each fish moves its own way:

| Fish | Behaviour |
|---|---|
| Sardinha | Calm, slow |
| Bagre | Steady, pulls deep |
| Dourado | Sudden dashes (jumps) |
| Arraia | Fades out now and then |
| Pirarucu | Heavy: pushes the ring away, narrower ring |

Our own mechanic, not a copy: a horizontal track with direct finger control, no vertical bar with gravity.

*Proposed,* to keep it fair for 40+ players: losing a fish costs no bait or energy; better rods from Ana widen
the ring. Her fishing shop also sells bait. The river biome fishes in its own yard.
After the beta (#329), Ana's group boat puts several players fishing side by side. The biggest fish need two at once.

## 9. NPCs

| NPC | Role |
|---|---|
| Tio Cedinho | The uncle and carpenter: story, notebook, daily orders, axe, big repairs |
| Tia Lurdinha | The village shop (venda) and the daily fair stall at its door; "Procura-se" requests |
| Ana | The player's cousin and self-proclaimed fishing champion. She teaches fishing, runs the fishing shop and takes groups out by boat after the beta (#329). |
| Dona Cida | The blacksmith: took over her father's forge; crafts tools to order (village.md section 7) |
| Danilo | Collects the shipping box at midnight and delivers letters |

## 10. Open

- **Stealing:** future scare tools.

- Weather: tuning backlog (section 6a).
- Soil: per plot vs per area; nutrient numbers; ore depletion rates.
- Market fees and price bands; mutirão limits; repair costs and timers.
- Fishing balance (window, speeds, ring width) after play tests.
- The biome set (4 proposed) and their exact numbers.
