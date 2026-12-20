# Fishing: species, spots, rods, quality, baits, prices and XP

#399 expands the beta to 17 species. Arraia and pirarucu remain in the boat model outside the beta.
The prices from #406 and Ana's shop from #328 still apply.

Builds on `game-design.md` section 8 (rhythm minigame), `economy-balance.md` (rod tiers, fish dishes) and `levels.md`
(one Nível since #404: it opens rods and spots, and fishing feeds it). Numbers: `tools/fish/fish-catalogue.ts` (prints these tables; `--check`
asserts the rules below and runs as `tools/fish/fish-catalogue.test.ts`). Never hand-edit the tables: change the script and paste its output.

## Rules

- **Fishing is a side income, never the core.** With a player's best rod, the best spot open at that rod's Nível pays
  15–35 % of what farming pays per energy. At level 1 (bamboo rod) it pays
  more than the first crops: the river farm's head start.
- **Every rod can catch every fish in its water.** A better rod shifts the bite weights and helps land the fish.
- **Difficulty** controls the fight and XP. Pacu retains the #406 price of 1,800, above the two harder new
  species truta and piracanjuba. These are the only exceptions to the harder-fish price check.
- **Stars** measure quality with the garden roll. Size follows quality.

- **A home spot filters the pool.** The public river has a bit of everything; a farm's own spot has only its group,
  so its prize fish bite at least twice as often there.
- **Bait changes wait time or species weights.** Its return depends on the rod and spot.
- **The Nível opens rods and spots** (`levels.md`, #404: no pesca craft). Fishing gives Nível XP as side work, and
  the garden gives at least 2.35× its XP per energy.

## Rods

Ana sells bronze for 4,000 réis and silver for 30,000 réis. The bamboo rod is free. The gold rod and boat
remain in the model for #329, outside the beta shop. Rod groups multiply the weight at that spot before normalization.

| Rod | Nível | Ring | Bambu group | Bronze group | Prata group |
|---|---|---|---|---|---|
| Bambu | 1 | normal | 1 | 0.15 | 0.03 |
| Bronze | 12 | +15% | 0.8 | 1 | 0.12 |
| Prata | 24 | +30% | 0.64 | 0.8 | 1 |

The final weights for pacu, pintado and tucunaré are 30% of the #399 draft at home and 20% at the public
river. This preserves existing prices including tucunaré at 4,300. Averaging four spots equally by day and
night, the three groups account for 94.6/4.8/0.6% on bamboo, 69.0/28.9/2.1% on bronze and 58.1/24.4/17.5%
on silver. The original 50/21/29% silver mix would exceed the farming-share ceiling at these prices.

## Spots

| Spot | Nível | Who fishes there |
|---|---|---|
| Rio do quintal | 1 | rio farms, in their own yard from day 1 |
| Rio da estrada | 18 | everyone: the public river on the map outside the farm, reached after the bridge repair (Nível 18, #275). Mixes the river's fish with the corredeira's and the lagoa's, all from the day it opens |
| Corredeira | 5 | serra farms, on their own land |
| Lagoa | 12 | mata farms, on their own land |
| Barco da Ana | 30 | after the beta (#329): everyone, from the village dock; group boat for 2–4 players. The pirarucu needs two at once |

A player can also fish at a friend's farm with the owner's ok: Nível XP as at home, and the fish belongs
to whoever caught it (it is not stealing). Campo farms have no water of their own and fish at the public river, from Nível 18.

## Species

Weights are the odds at a spot, by day / by night (0 never bites then). At the public river, a fish of the corredeira
or the lagoa bites there as soon as the river opens (Nível 18). Price is at quality Comum. Fight kinds: `calm`, `deep`, `jump`,
`vanish`, `heavy` are the prototype's; `nibble` and `strike` are new. Each is a rhythm pattern (section "Minigame").

| Peixe | Raridade | Onde (dia / noite) | Briga | Dificuldade | Grupo da vara | Tamanho | Preço Comum | XP extra ao pescar (× do lance) |
|---|---|---|---|---|---|---|---|---|
| Lambari | comum | rio 40/10, corredeira 40/25, estrada 40/12.5 | calm | 1 | bambu | 8–15 cm | 6 | +0 |
| Tilápia | comum | rio 30/10, lagoa 35/20, estrada 30/10 | calm | 1 | bambu | 20–35 cm | 11 | +0 |
| Cará | comum | rio 10/5, lagoa 35/25, estrada 17.5/12.5 | nibble | 1 | bambu | 10–20 cm | 10 | +0 |
| Piau | comum | rio 20/15, corredeira 25/15, estrada 20/15, barco 25/15 | nibble | 2 | bambu | 20–40 cm | 14 | +0.1 |
| Cascudo | comum | corredeira 35/40, estrada 17.5/20 | deep | 2 | bambu | 15–30 cm | 16 | +0.1 |
| Bagre | comum | rio 0/35, estrada 0/35, barco 0/30 | deep | 2 | bambu | 30–60 cm | 18 | +0.1 |
| Mandi | comum | rio 0/25, estrada 0/25 | nibble | 2 | bambu | 15–30 cm | 17 | +0.1 |
| Jeju | comum | lagoa 20/35, estrada 10/17.5 | deep | 2 | bambu | 15–30 cm | 15 | +0.1 |
| Traíra | incomum | rio 20/28, lagoa 20/30, estrada 10/15 | strike | 3 | bronze | 30–60 cm | 65 | +0.3 |
| Dourado | raro | rio 12/6, corredeira 14/6, estrada 7/3, barco 4/2 | jump | 4 | bronze | 50–100 cm | 175 | +0.5 |
| Piabanha | incomum | corredeira 20/22, estrada 10/11 | jump | 3 | bronze | 30–60 cm | 90 | +0.3 |
| Piranha | incomum | lagoa 15/10, estrada 7.5/5 | strike | 3 | bronze | 15–35 cm | 70 | +0.3 |
| Pacu | raro | rio 6.6/4.8, lagoa 7.2/7.2, estrada 2.4/2.4 | heavy | 3 | prata | 30–60 cm | 1800 | +0.3 |
| Pintado | raro | rio 4.8/6.6, estrada 1.6/2.2 | heavy | 4 | prata | 80–150 cm | 2000 | +0.5 |
| Tucunaré | raro | lagoa 5.4/2.4, estrada 1.8/0.8 | strike | 4 | prata | 30–70 cm | 4300 | +0.5 |
| Truta | raro | corredeira 22/12, estrada 11/6 | jump | 4 | prata | 25–50 cm | 500 | +0.5 |
| Piracanjuba | raro | corredeira 16/22, estrada 8/11 | heavy | 4 | prata | 40–70 cm | 560 | +0.5 |
| Arraia | muito raro | barco 0.6/1 | vanish | 5 | prata | 50–100 cm | 6200 | +0.8 |
| Pirarucu | lendário | barco 0.08/0.08 | heavy | 5 | ouro | 150–300 cm | 88000 | +0.8 |

## Quality and size

The garden's rollQuality uses good or perfect taps divided by all hits, misses and tapped feints. Below
50% care no stars are possible. Three stars require at least 90% care. The chance is (20% + two percentage
points per level above the fish's reference, capped at ten levels, plus shared luck) times care. The reference
is the group's level. There is no seasonal cap, bait bonus or rod bonus. An independent roll chooses
the size inside the quality band, split at 60%, 85% and 97% of the species range. Price multipliers are
1, 1.25, 1.75 and 2.5, rounded down at sale.

The reference model uses 30% clean catches and 70% at 0.7 care. It assumes 30% and 13% landing chances
one and two ranks above the held rod. See the separate replay below for outcomes from simulated taps.

| Referência | Comum | Bom | Ótimo | Perfeito |
|---|---|---|---|---|
| Nível do peixe +0 | 84.2% | 10.3% | 4.9% | 0.6% |
| Nível do peixe +5 | 76.3% | 15.4% | 7.4% | 0.9% |
| Nível do peixe +10 | 68.4% | 20.5% | 9.9% | 1.2% |

## What it pays: réis per energy (day / night)

A cast costs 2 energy. These estimates include quality and use no bait. The spot's Nível is in brackets.
For the beta rods, `tools/crops/energy-sim.ts --table` gives the newest crop's profit divided by the cost of a
cycle. At Nível 12 girassol earns 220 / 3 ≈ 73 réis per energy. At Nível 24 morango earns 1,640 / 3 ≈ 547.
Gold retains the post-beta model's reference until the boat returns.

| Lugar (Nível) | Vara de bambu (Nível 1) | Vara de bronze (Nível 12) | Vara de prata (Nível 24) | Vara de ouro (Nível 30) |
|---|---|---|---|---|
| Rio do quintal (1) | 6 / 8 | 19 / 19 | 106 / 104 | 112 / 110 |
| Rio da estrada (18) | 6 / 8 | 17 / 16 | 85 / 72 | 91 / 77 |
| Corredeira (5) | 7 / 7 | 22 / 21 | 75 / 80 | 80 / 86 |
| Lagoa (12) | 7 / 7 | 20 / 19 | 165 / 122 | 176 / 129 |
| Barco da Ana (30) | 8 / 9 | 22 / 16 | 136 / 113 | 334 / 240 |
| Lavoura no Nível da vara | 3 | 73 | 547 | 1370 |

The rule, at the best spot open at the rod's Nível (a friend's or the public one counts):

| Vara | Nível | Melhor lugar aberto | Réis por energia | % da lavoura no nível | XP por energia (% da horta) |
|---|---|---|---|---|---|
| Vara de bambu | 1 | Rio do quintal (noite) | 7.9 | 263% | 37% |
| Vara de bronze | 12 | Corredeira | 21.7 | 30% | 39% |
| Vara de prata | 24 | Lagoa | 165.3 | 30% | 39% |
| Vara de ouro | 30 | Barco da Ana | 333.8 | 24% | 40% |

## Replay against da09f072

Run `pnpm exec tsx tools/fish/replay-comparison.ts` for this table. The fixed prior column used the
same profile on da09f072 with its size roll and clean-catch bonus. Each run uses 40,000 fights per
species and rod, fight seeds 7919n + 1 starting at n = 0, tap seed 1000 × difficulty + base hits, and
quality or size seed 100 per species, drawn on landing. We weight by the exact bite pool, charge two
energy per cast, use no bait and include only open spots at each rod's unlock. This models taps and
escapes, with no human timing data. Values are réis per energy. The crop column uses the actual newest
seed return, including 1.33 at Nível 1 instead of the historical reference of 3. Percentages and deltas
use unrounded values.

| Rod | Spot | Time | Prior | Now | Δ | Change | Crop | Prior / crop | Now / crop |
|---|---|---|---|---|---|---|---|---|---|
| bambu | rio | day | 6.43 | 6.29 | -0.14 | -2.24% | 1.33 | 482.24% | 471.43% |
| bambu | rio | night | 9.81 | 8.92 | -0.89 | -9.07% | 1.33 | 736.04% | 669.25% |
| bronze | rio | day | 7.94 | 23.48 | 15.54 | 195.69% | 73.33 | 10.83% | 32.02% |
| bronze | rio | night | 10.74 | 22.98 | 12.24 | 113.91% | 73.33 | 14.65% | 31.34% |
| bronze | corredeira | day | 10.96 | 24.47 | 13.51 | 123.33% | 73.33 | 14.94% | 33.37% |
| bronze | corredeira | night | 9.68 | 23.70 | 14.03 | 144.98% | 73.33 | 13.19% | 32.32% |
| bronze | lagoa | day | 12.80 | 21.59 | 8.79 | 68.73% | 73.33 | 17.45% | 29.44% |
| bronze | lagoa | night | 19.31 | 22.70 | 3.38 | 17.51% | 73.33 | 26.34% | 30.95% |
| prata | rio | day | 7.98 | 124.01 | 116.03 | 1454.87% | 546.67 | 1.46% | 22.68% |
| prata | rio | night | 10.78 | 122.07 | 111.28 | 1031.86% | 546.67 | 1.97% | 22.33% |
| prata | corredeira | day | 11.02 | 88.99 | 77.96 | 707.24% | 546.67 | 2.02% | 16.28% |
| prata | corredeira | night | 9.72 | 95.12 | 85.40 | 878.77% | 546.67 | 1.78% | 17.40% |
| prata | lagoa | day | 183.66 | 189.56 | 5.90 | 3.21% | 546.67 | 33.60% | 34.68% |
| prata | lagoa | night | 170.13 | 139.72 | -30.41 | -17.87% | 546.67 | 31.12% | 25.56% |
| prata | estrada | day | 84.70 | 99.65 | 14.95 | 17.66% | 546.67 | 15.49% | 18.23% |
| prata | estrada | night | 63.57 | 84.71 | 21.14 | 33.25% | 546.67 | 11.63% | 15.50% |

## Home spot or public river

At Nível 24 the public river by day pays 15.6% of farming in the reference model (target 14–22%).

The table gives the average number of casts per prize fish.

| Peixe | Pesqueiro de casa: 1 em N lances | Rio da estrada: 1 em N lances |
|---|---|---|
| Cascudo | Corredeira: 3 | 9 |
| Dourado | Corredeira: 12 | 30 |
| Pacu | Lagoa: 16 | 68 |
| Tucunaré | Lagoa: 25 | 106 |

Serra farms get the corredeira at Nível 5, with piabanha, truta and piracanjuba in the pool.

## Bait

Fishing without bait is the baseline. Landing a fish uses one active bait. An escape uses none.
If the rod, spot and time allow none of the species that a lure targets, the lure stays in the bag. Ana gives a free
can of ten worms once, on the first conversation with space in the Bolsa, and sells one to ten units per order.
The shop reads `FISHING_SHOP` and the bite pool reads `BAITS` in shared `fishing/catalogue.ts`.

| Bait | Nível | Réis per unit | Effect |
|---|---|---|---|
| Minhoca | 1 | 1 | 20% shorter wait |
| Massa de fubá | 5 | 2 | tilápia, piau, pacu ×1.5 |
| Isca viva | 10 | 3 | traíra, dourado ×2 |
| Isca boa | 18 | 25 | pacu, tucunaré, traíra, dourado ×1.5 |
| Isca de tucunaré | 18 | 40 | tucunaré ×2.5 |
| Isca de fruta | — | outside the shop | pacu ×1.6, piau ×1.5 |

The table compares each bait with fishing unbaited at the same rod's best open spot, after deducting bait cost
per landed fish. Values are réis per energy. Shorter waits save time without changing the number of casts per
energy. Each rod uses the spots available at its unlock level, including hypothetical comparisons with baits
sold at higher levels.

| Isca | Vara de bambu: melhor lugar | Vara de bronze: melhor lugar | Vara de prata: melhor lugar | Vara de ouro: melhor lugar |
|---|---|---|---|---|
| Sem isca | 8 (+0.0%) | 22 (+0.0%) | 165 (+0.0%) | 334 (+0.0%) |
| Minhoca (1 réis) | 7 (-5.6%) | 21 (-2.0%) | 165 (-0.3%) | 333 (-0.1%) |
| Massa de fubá (2 réis) | 7 (-12.5%) | 20 (-9.2%) | 169 (+2.4%) | 239 (-28.3%) |
| Isca viva (3 réis) | 7 (-12.9%) | 25 (+15.3%) | 145 (-12.2%) | 297 (-11.1%) |
| Isca boa (25 réis) | -3 (-134.3%) | 13 (-37.9%) | 202 (+22.1%) | 304 (-9.0%) |
| Isca de tucunaré (40 réis) | 8 (+0.0%) | 22 (+0.0%) | 263 (+59.2%) | 334 (+0.0%) |
| Isca de fruta | 8 (+0.1%) | 21 (-5.2%) | 193 (+16.6%) | 240 (-28.0%) |

On silver at Nível 24 the lagoon by day pays 165.28 without bait and 263.20 after the tucunaré lure
(40 per landing from Nível 18), +59.2% compared with the old model's +58.0%. This is about 48% of
morango. The 15–35% target applies to unbaited fishing. On bronze at Nível 18 that lure now activates
in the lagoon and public river. It cuts lagoon income by day from 20.45 to 8.53 and can cost more
than the sale proceeds on the public river at night.

## Prizes: rare fish are rare and worth it

Each prize is valued at its rod's Nível using the farming reference above and the casual income interpolated
by `day` in `tools/crops/items-catalogue.ts`. The shipping box prices stored fish at collection, including
pending stock. Paid receipts and orders already drawn keep their recorded amounts.

| Peixe | Lugar, vara | 1 em N lances | Preço Comum | Energia de lavoura | Dias de renda (DAY) |
|---|---|---|---|---|---|
| Traíra | lagoa, bronze | 7 | 65 | 0.9 | 0.01 |
| Dourado | corredeira, bronze | 12 | 175 | 2.4 | 0.02 |
| Piabanha | corredeira, bronze | 7 | 90 | 1.2 | 0.01 |
| Piranha | lagoa, bronze | 9 | 70 | 1.0 | 0.01 |
| Pacu | lagoa, prata | 16 | 1800 | 3.3 | 0.02 |
| Pintado | rio, prata | 29 | 2000 | 3.7 | 0.02 |
| Tucunaré | lagoa, prata | 25 | 4300 | 7.9 | 0.05 |
| Truta | corredeira, prata | 8 | 500 | 0.9 | 0.01 |
| Piracanjuba | corredeira, prata | 11 | 560 | 1.0 | 0.01 |
| Arraia | barco, prata | 54 | 6200 | 11.3 | 0.07 |
| Pirarucu | barco, ouro | 190 | 88000 | 64.2 | 0.73 |

## XP

One Nível (#404, owner 2026-12-17): all fishing XP goes to the Nível.
- **Each cast:** side work, 35 % of the newest seed's XP per energy, per energy spent casting (`levels.md`).
- **Each landed fish:** its difficulty's share of the cast's XP on top (species table: +0 to +0.8).
- **First of a species** (the fisher's album): the side XP of 10 energy, once.

On average 37–42 % of the garden's XP per energy (rule table); the garden stays at least 2.35× ahead.

## Records and the weekly contest

- **Album:** losing a hooked fish records a sighting with zero catches, preserving first-catch XP. It keeps each player's biggest fish of each species (size in cm and its quality). The village board shows
  the server's record per species.
- **Concurso da Ana:** each Monday a species is drawn among those that bite at the public river, so no biome is
  left out (never the boat's fish). The biggest catch by Sunday wins. Prizes are a trophy decoration and a title for
  the top 3 and a keepsake for everyone who enters; little money.

## Piracema

As the real closed season: 1 November to 28 February, opening with the weather sim's first heavy rains after
1 November (so it can start a few days late). Native migratory fish still bite but go back to the water: a released
fish gives XP, counts in the album and for records, and cannot be sold. Fish from elsewhere (tilápia, tucunaré) can
be kept, as under the real law.

| Peixe | Piracema (1/nov–28/fev) | Concurso da semana |
|---|---|---|
| Lambari | pode levar | sim |
| Tilápia | pode levar (de fora) | sim |
| Cará | pode levar | sim |
| Piau | soltar | sim |
| Cascudo | soltar | sim |
| Bagre | pode levar | sim |
| Mandi | soltar | sim |
| Jeju | pode levar | sim |
| Traíra | pode levar | sim |
| Dourado | soltar | sim |
| Piabanha | soltar | sim |
| Piranha | pode levar | sim |
| Pacu | soltar | sim |
| Pintado | soltar | sim |
| Tucunaré | pode levar (de fora) | sim |
| Truta | pode levar (de fora) | sim |
| Piracanjuba | soltar | sim |
| Arraia | pode levar | — |
| Pirarucu | pode levar | — |

The design simulation assigns no sale value to released fish. Bronze still earns 17.77 réis per energy
and silver 105.45 at their best open spots, above the 15% floor. This models a future release rule.

## Minigame: rhythm

Decided (Lucas, 2026-12-07): the fight is the **rhythm** variant (C), replacing Aim. A ring shrinks toward a circle;
tap when it touches. Prototype: `docs/design/prototypes/pesca.html` (opens on Ritmo, Normal).

**One hook bar** (Lucas, 2026-12-07; no escape bar): it starts at a value set by the fish's difficulty, drains outside
feints, rises on a good tap and drops on a miss, a late tap (the ring passed) or a tapped feint. Full: the fish is
landed. Empty: the fish gets away. So missing a lot also loses faster.

| Difficulty | Starts at | Drains per second | Fair player lands (target) |
|---|---|---|---|
| 1 | 50 % | 2 % | ~100 % (95 %) |
| 2 | 45 % | 3 % | ~100 % (90 %) |
| 3 | 35 % | 4.5 % | ~97 % (80 %) |
| 4 | 30 % | 5.5 % | ~78 % (65 %) |
| 5 | 30 % | 5.5 % | ~50–60 % (50 %) |

Above the rod group, one rank multiplies start/drain by 0.8/2.8 and two by 0.7/3.1.
Each rank above adds a required hit. Each rank below removes one, down to three.
The fair-player tests require 25–35% and 10–16% landed respectively, averaged over eligible species.

A perfect tap adds what fills the rest of the bar in the fish's number of hits (lambari 4, pirarucu 7) plus one
beat's drain; a good tap adds 60 % of that; a miss takes 10 %.

**No unwinnable beat when the bar is low** (Lucas, 2026-12-07): a feint (red ring) or a strike's pause comes only
while the bar is at 50 % or more. Under 50 % every beat can be scored.

**Feints** freeze the drain for the whole beat. Let the red ring with the cream dash pass to keep the bar
and the perfect catch intact. Tapping it costs 10 percentage points once and breaks the perfect catch.
The first beat, the beat after a feint, fast doubles, paused strikes, fading rings and rings shorter than 750 ms
are always free of feints. On eligible beats the odds from difficulty one to five are 0%, 5%, 7%, 9% and 10%.
The dourado keeps its 25% chance. Rod upgrades widen the tap window without changing the pattern.

"Fair player" is a model, not a measurement: a 40+ player who misses 9 % of beats at 1 up to 25 % at 5 (30 % on
the arraia's fading ring), lands half the rest perfect, and taps one feint in five. Under it a lambari takes about
8 s, a traíra 16 s, a pirarucu 21 s and a dourado 18 s. Tune with real play; the landing rates feed the
catalogue's `LAND_RATE_BY_STARS`, which stays as decided until play tests say otherwise.

**Higher difficulties make the beat less predictable:** at each beat the tempo may change suddenly, more often and by more for
harder fish (no change at 1; 15 % of beats at 2 up to 45 % at 5, tempo within ±12 % per difficulty level, 0.55–1.5× the
fish's base beat). Each fight kind adds its own pattern:

| Kind | Rhythm pattern |
|---|---|
| calm | steady beat |
| deep | steady, slower beat, more taps to tire |
| nibble | now and then a quick double beat (the next ring comes at less than half the time) |
| strike | now and then a pause (0.8–1.4 s) and then a fast ring |
| jump | feints: a red ring that must not be tapped (25 %) |
| vanish | the ring fades out halfway (40 % of beats): tap from memory |
| heavy | many taps; the tempo swells and eases slowly |

**One difficulty: Normal** (Lucas, 2026-12-07; no Tranquilo): no warnings before a tempo change. A wider rod ring is a wider hit window. Losing a fish
costs no bait. Casting already spent the energy.

## Open

1. Rhythm numbers (tempo odds and spread per difficulty, pattern odds, hook start/drain/gain/miss) are a first guess in
   the prototype: tune in play tests.
