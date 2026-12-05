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
- **Big repairs go to Mané**: you pay him, he walks to your farm and works there for a real-time duration (house,
  well, bridge, mill). *Proposed:* friends' mutirão help shortens the timer.

*Proposed* repair list and what each unlocks:

| Repair | Unlocks |
|---|---|
| Clear scrub / rocks / stumps | More plots, wood, stone |
| Well | Watering near the plots |
| Fence + doghouse | The dog arrives (guards against theft) |
| Barn (paiol) | Bigger inventory |
| River bridge | Fishing with Seu Zeca |
| Monjolo + wood oven | Processing (fubá, flour, roasted coffee, sweets), worth more at the fair |
| Greenhouse | Planting against the weather |
| House rooms | Comfort bonuses (energy, storage), notebook pages |

## 5. Daily loop

- **Morning:** Tio Cedinho's order of the day; plant the long crops; water (rain may do it).
- **During the day:** short sessions: harvest the quick crops, clear and repair, cut wood, visit friends (help or
  steal), buy at the fair.
- **Night** (energy regenerates faster, as in the old game): fishing, group boat, mutirão, the fair.

Watering is **required** for crops to grow; rain waters every plot, drought asks for more water. Weather details
are open (section 9).

## 6. Social: needing each other

- **Visit and live presence:** one Colyseus room per farm; owner and visitors see each other (rewrite plan).
- **Steal stays on for everyone, family included.** Ripe crops, the dog guards, thief and owner split the yield as
  in the old game (60/40).
- **Help:** on a friend's farm you can water, scare off pests, or give a hand in a mutirão. Help costs your energy and
  raises your reputation.
- **Mutirão:** *proposed:* big repairs accept one hand per friend per day; each hand shortens the work.
- **Player market and request board** in the village: *proposed* async stalls with a fee and a price band to avoid
  abuse; "I need 20 corn" requests that anyone can fill.
- **Village fair (NPC):** a stall in the village centre with **new items every day** (rare seeds, repair parts,
  bait). This is what a solo player leans on; there is no bot neighbour.
- **Village restoration (whole server):** *proposed:* everyone donates to rebuild the square and the bandstand;
  when it completes, the Festa da Colheita returns as an event.
- **Family:** *proposed:* a family group whose farms sit side by side on the map with a gate between them.

### Reputation: one bar

- One bar from **Malandro (-100)** to **Bom Vizinho (+100)**, everyone starts at **0**.
- Stealing lowers it. Helping, mutirão, filling requests and donating to the village raise it. Being stolen from
  does not move it (victims are never punished).
- *Proposed:* it drifts slowly back to the middle when idle, so fame can change.
- **Both sides have perks** (decided): Bom Vizinho gets NPC discounts, friends' dogs let them pass, mutirão
  yields more; Malandro steals faster and other dogs notice later, but everyone sees the reputation on their sign.
- The old titles (Lenda do Crime, Rei dos Ladrões, ...) become ranges on the bar.

## 7. Progression (acts)

1. **Chegada:** clear the land, fix the well, first plots.
2. **Pôr de pé:** fence, doghouse and dog, barn.
3. **O rio:** the bridge, fishing with Seu Zeca.
4. **Engenho:** monjolo and oven, processing, selling at the fair and market.
5. **A vila:** the server's village restoration and the Festa da Colheita.

Level and XP stay (crop XP as in the old game) but most unlocks come from repairs.

## 8. Fishing: live minigame (aim)

Replaces the old automatic expeditions. Prototype:
[Protótipo de pesca](https://claude.ai/artifact/GDRtCQvYwv4y5j2BJj4qk5)
(source: `docs/design/prototypes/pesca.html`, open it in a browser).

Decided: **the Aim variant, at the prototype's Normal difficulty**, balanced later in play tests.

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

*Proposed,* to keep it fair for 40+ players: losing a fish costs no bait or energy; rod upgrades (from Mané) widen
the ring; bait comes from the farm (worms when tilling, corn, fubá from the monjolo); the river biome fishes in its
own yard; the group boat with Seu Zeca puts several players fishing side by side, and the biggest fish need two at
once.

## 9. NPCs

| NPC | Role |
|---|---|
| Tio Cedinho | The uncle: story, notebook, daily orders |
| Tia Lurdinha | The village shop (venda) |
| Mané | Woodsman and carpenter: axe, big repairs, rod upgrades |
| Seu Zeca | River and boats: fishing, group boat |
| Fair vendor *(new, proposed)* | The daily stall with new items |

## 10. Open

- Weather: rain, drought, wind; how much it affects watering and growth; per-biome odds.
- Family group: how families form, adjacency on the map.
- Market fees and price bands; mutirão limits; repair costs and timers.
- Fishing balance (window, speeds, ring width) after play tests.
- The biome set (4 proposed) and their exact numbers.
