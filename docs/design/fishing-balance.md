# Fishing: species, spots, rods, quality, baits, prices and XP

The two rivers host 22 species. Arraia and pirarucu remain in the boat model outside the beta.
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

Averaging both rivers and all four weather/time windows equally, the group percentages are
95.2/4.4/0.4 on bamboo, 73.2/25.4/1.5 on bronze and 64.2/22.7/13.1 on silver (rounded).

## Spots

| Spot | Nível | Who fishes there |
|---|---|---|
| Rio do quintal | 1 | rio farms, in their own yard from day 1 |
| Rio da estrada | 18 | everyone: the public river on the map outside the farm, reached after the bridge repair (Nível 18, #275). All 22 species are available, seven per window |
| Barco da Ana | 30 | after the beta (#329): everyone, from the village dock; group boat for 2–4 players. The pirarucu needs two at once |

A player can also fish at a friend's farm with the owner's ok: Nível XP as at home, and the fish belongs
to whoever caught it (it is not stealing). Campo, Mata and Serra farms have no home fishing spot and fish at the public river, from Nível 18.

## Species

The server uses the sky over the water when casting. Rain and storms both start at the HUD threshold
of 0.2 mm/h. Day is 06:00 inclusive to 18:00 exclusive in Brasília at the bite. Weather and time filter
before rods or bait. Village orders use the home river at the time of drawing, capped at the equipped rod
group and limited to species with a bite share of at least 10%. Boat weights are independent of rain.

Weights are the odds at a spot, by day / by night (0 never bites then). All public river species
can bite as soon as the river opens (Nível 18). Price is at quality Comum. Fight kinds: `calm`, `deep`, `jump`,
`vanish`, `heavy` are the prototype's; `nibble` and `strike` are new. Each is a rhythm pattern (section "Minigame").

| Peixe | Raridade | Clima nos rios | Onde (dia / noite) | Briga | Dificuldade | Grupo da vara | Tamanho | Preço Comum | XP extra ao pescar (× do lance) |
|---|---|---|---|---|---|---|---|---|---|
| Lambari | comum | seco | rio 15.8613/0, estrada 10.3696/0 | calm | 1 | bambu | 8–15 cm | 6 | +0 |
| Canivete | comum | chuva | rio 40/0, estrada 29.0823/0 | calm | 1 | bambu | 8–16 cm | 7 | +0 |
| Tilápia | comum | seco | rio 29.6273/0, estrada 45.6018/0 | calm | 1 | bambu | 20–35 cm | 11 | +0 |
| Cará | comum | seco | rio 0/10.921, estrada 0/15.1724 | nibble | 1 | bambu | 10–20 cm | 10 | +0 |
| Piau | comum | chuva | rio 0/37.5923, estrada 0/34.6587, barco 25/15 | nibble | 2 | bambu | 20–40 cm | 14 | +0.1 |
| Curimba | comum | chuva | rio 24.1246/0, estrada 35.3212/0 | nibble | 2 | bambu | 30–60 cm | 14 | +0.1 |
| Cascudo | comum | seco | estrada 0/13.4064 | deep | 2 | bambu | 15–30 cm | 16 | +0.1 |
| Bagre | comum | chuva | rio 0/31.8679, estrada 0/18.3862, barco 0/30 | deep | 2 | bambu | 30–60 cm | 18 | +0.1 |
| Mandi | comum | seco | rio 0/25, estrada 0/13.2153 | nibble | 2 | bambu | 15–30 cm | 17 | +0.1 |
| Jeju | comum | chuva | estrada 0/17.5 | deep | 2 | bambu | 15–30 cm | 15 | +0.1 |
| Sarapó | comum | seco | estrada 0/17.2826 | deep | 2 | bambu | 20–45 cm | 16 | +0.1 |
| Traíra | incomum | seco | rio 30.0236/18.769, estrada 23.5432/21.286 | strike | 3 | bronze | 30–60 cm | 65 | +0.3 |
| Dourado | raro | chuva | rio 10.3933/7.6562, estrada 4.6922/3.5942, barco 4/2 | jump | 4 | bronze | 50–100 cm | 175 | +0.5 |
| Piabanha | incomum | chuva | estrada 6.1801/0 | jump | 3 | bronze | 30–60 cm | 90 | +0.3 |
| Piranha | incomum | seco | estrada 3.2056/0 | strike | 3 | bronze | 15–35 cm | 70 | +0.3 |
| Pacu | raro | seco | rio 1.6302/2.3712, estrada 0.8246/1.5218 | heavy | 3 | prata | 30–60 cm | 1800 | +0.3 |
| Pintado | raro | chuva | rio 4.032/3.7163, estrada 1.4307/1.2388 | heavy | 4 | prata | 80–150 cm | 2000 | +0.5 |
| Tucunaré | raro | seco | estrada 0.8551/0 | strike | 4 | prata | 30–70 cm | 4300 | +0.5 |
| Truta | raro | chuva | estrada 16.4101/0 | jump | 4 | prata | 25–50 cm | 500 | +0.5 |
| Matrinxã | raro | seco | rio 5.5429/2.4932, estrada 2.95/2.9694 | jump | 4 | prata | 35–65 cm | 1900 | +0.5 |
| Piracanjuba | raro | chuva | estrada 0/11 | heavy | 4 | prata | 40–70 cm | 560 | +0.5 |
| Jaú | muito raro | chuva | rio 1.1821/1.3559, estrada 0.5091/0.2882 | heavy | 5 | prata | 100–190 cm | 4600 | +0.8 |
| Arraia | muito raro | — | barco 0.6/1 | vanish | 5 | prata | 50–100 cm | 6200 | +0.8 |
| Pirarucu | lendário | — | barco 0.08/0.08 | heavy | 5 | ouro | 150–300 cm | 88000 | +0.8 |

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

## What it pays: réis per energy (dry day / dry night / rainy day / rainy night)

A cast costs 2 energy. These estimates include quality and use no bait. The spot's Nível is in brackets.
For the beta rods, `tools/crops/energy-sim.ts --table` gives the newest crop's profit divided by the cost of a
cycle. At Nível 12 girassol earns 220 / 3 ≈ 73 réis per energy. At Nível 24 morango earns 1,640 / 3 ≈ 547.
Gold retains the post-beta model's reference until the boat returns.

| Lugar (Nível) | Vara de bambu (Nível 1) | Vara de cobre (Nível 12) | Vara de prata (Nível 24) | Vara de ouro (Nível 30) |
|---|---|---|---|---|
| Rio do quintal (1) | 5.7 / 7.9 / 5.7 / 8.3 | 19.4 / 19.5 / 19.2 / 19.1 | 105.4 / 103.6 / 105.7 / 103.9 | 112.4 / 110.0 / 114.3 / 112.4 |
| Rio da estrada (18) | 5.8 / 7.6 / 6.0 / 7.7 | 17.0 / 16.5 / 17.1 / 14.2 | 83.8 / 72.1 / 85.4 / 72.5 | 89.3 / 76.6 / 91.9 / 77.9 |
| Barco da Ana (30) | 8.1 / 8.7 / 8.1 / 8.7 | 22.3 / 16.2 / 22.3 / 16.2 | 136.3 / 112.6 / 136.3 / 112.6 | 333.8 / 240.2 / 333.8 / 240.2 |
| Lavoura no Nível da vara | 3 | 73 | 547 | 1370 |

The rule, at the best spot open at the rod's Nível (a friend's or the public one counts):

| Vara | Nível | Melhor lugar aberto | Réis por energia | % da lavoura no nível | XP por energia (% da horta) |
|---|---|---|---|---|---|
| Vara de bambu | 1 | Rio do quintal (noite) (chuva) | 8.3 | 277% | 38% |
| Vara de cobre | 12 | Rio do quintal (noite) | 19.5 | 27% | 40% |
| Vara de prata | 24 | Rio do quintal (chuva) | 105.7 | 19% | 39% |
| Vara de ouro | 30 | Barco da Ana | 333.8 | 24% | 40% |

## Replay against c5930d684

Run `pnpm exec tsx tools/fish/replay-comparison.ts` for this table. The fixed prior column used the
same profile on c5930d684 with the previous all-weather pools. Each run uses 40,000 fights per
species and rod, fight seeds 7919n + 1 starting at n = 0, tap seed 1000 × difficulty + base hits, and
quality or size seed 100 per species, drawn on landing. We weight by the exact bite pool, charge two
energy per cast, use no bait and include only open spots at each rod's unlock. This models taps and
escapes, with no human timing data. Values are réis per energy. The crop column uses the actual newest
seed return, including 1.33 at Nível 1 instead of the historical reference of 3. Percentages and deltas
use unrounded values.

| Rod | Spot | Time | Prior | Now | Δ | Change | Crop | Prior / crop | Now / crop |
|---|---|---|---|---|---|---|---|---|---|
| bambu | rio | day dry | 6.29 | 6.37 | 0.08 | 1.29% | 1.33 | 471.43% | 477.53% |
| bambu | rio | night dry | 8.92 | 9.12 | 0.19 | 2.15% | 1.33 | 669.25% | 683.66% |
| bambu | rio | day rain | 6.29 | 5.78 | -0.51 | -8.04% | 1.33 | 471.43% | 433.54% |
| bambu | rio | night rain | 8.92 | 8.94 | 0.02 | 0.19% | 1.33 | 669.25% | 670.50% |
| bronze | rio | day dry | 23.48 | 21.96 | -1.52 | -6.48% | 73.33 | 32.02% | 29.94% |
| bronze | rio | night dry | 22.98 | 23.06 | 0.08 | 0.35% | 73.33 | 31.34% | 31.45% |
| bronze | rio | day rain | 23.48 | 20.63 | -2.85 | -12.14% | 73.33 | 32.02% | 28.13% |
| bronze | rio | night rain | 22.98 | 20.17 | -2.82 | -12.26% | 73.33 | 31.34% | 27.50% |
| prata | rio | day dry | 124.01 | 122.72 | -1.28 | -1.03% | 546.67 | 22.68% | 22.45% |
| prata | rio | night dry | 122.07 | 120.24 | -1.83 | -1.50% | 546.67 | 22.33% | 21.99% |
| prata | rio | day rain | 124.01 | 124.10 | 0.10 | 0.08% | 546.67 | 22.68% | 22.70% |
| prata | rio | night rain | 122.07 | 121.37 | -0.70 | -0.57% | 546.67 | 22.33% | 22.20% |
| prata | estrada | day dry | 99.65 | 96.92 | -2.73 | -2.74% | 546.67 | 18.23% | 17.73% |
| prata | estrada | night dry | 84.71 | 83.76 | -0.95 | -1.12% | 546.67 | 15.50% | 15.32% |
| prata | estrada | day rain | 99.65 | 99.83 | 0.18 | 0.18% | 546.67 | 18.23% | 18.26% |
| prata | estrada | night rain | 84.71 | 85.93 | 1.22 | 1.44% | 546.67 | 15.50% | 15.72% |

## Home spot or public river

At Nível 24 the public river by rainy day pays 15.6% of farming in the reference model (target 14–22%).

The table gives expected casts per selected prize fish in its matching weather.

| Peixe | Período | Pesqueiro de casa: 1 em N lances | Rio da estrada: 1 em N lances |
|---|---|---|---|
| Dourado | dia | Rio do quintal: 9 | 20 |
| Dourado | noite | Rio do quintal: 12 | 25 |
| Pacu | dia | Rio do quintal: 44 | 89 |
| Pacu | noite | Rio do quintal: 21 | 46 |
| Pintado | dia | Rio do quintal: 19 | 65 |
| Pintado | noite | Rio do quintal: 20 | 67 |
| Jaú | dia | Rio do quintal: 75 | 218 |
| Jaú | noite | Rio do quintal: 67 | 341 |

Piranha, tucunaré, sarapó, cascudo, piabanha, truta, jeju and piracanjuba are found only at the public river.

## Bait

Fishing without bait is the baseline. Landing a fish uses one active bait. An escape uses none.
If the rod, spot and time allow none of the species that a lure targets, the lure stays in the bag. Ana gives a free
can of ten worms once, on the first conversation with space in the Bolsa, and sells one to ten units per order.
The shop reads `FISHING_SHOP` and the bite pool reads `BAITS` in shared `fishing/catalogue.ts`.

| Bait | Nível | Réis per unit | Effect |
|---|---|---|---|
| Minhoca | 1 | 1 | 20% shorter wait |
| Massa de fubá | 5 | 2 | tilápia, piau, curimba, pacu ×1.5 |
| Isca viva | 10 | 3 | traíra, dourado ×2 |
| Isca boa | 18 | 25 | pacu, matrinxã, tucunaré, traíra, dourado ×1.5 |
| Isca de tucunaré | 18 | 40 | tucunaré ×2.5 |
| Isca de fruta | — | outside the shop | pacu ×1.6, piau and curimba ×1.5 |

At the first level each rod and spot can be used together, each column picks the best time and weather.
Only baits available at that level compete with unbaited casts. Fruit is modelled separately.

| Ponto | Vara | Nível | Sem isca | Melhor opção disponível | Isca de fruta (simulação) |
|---|---|---|---|---|---|
| Rio do quintal | Vara de bambu | 1 | 8.32 | Sem isca 8.32 | 8.04 |
| Rio do quintal | Vara de cobre | 12 | 19.48 | Isca viva 24.49 | 20.43 |
| Rio do quintal | Vara de prata | 24 | 105.68 | Massa de fubá 121.90 | 126.50 |
| Rio da estrada | Vara de bambu | 18 | 8.21 | Sem isca 8.21 | 8.08 |
| Rio da estrada | Vara de cobre | 18 | 17.44 | Isca viva 19.51 | 17.66 |
| Rio da estrada | Vara de prata | 24 | 85.40 | Isca de tucunaré 98.22 | 89.57 |

The table compares each bait with fishing unbaited at the same rod's best open spot, after deducting bait cost
per landed fish. Values are réis per energy. Shorter waits save time without changing the number of casts per
energy. Each rod uses the spots available at its unlock level, including hypothetical comparisons with baits
sold at higher levels.

| Isca | Vara de bambu: melhor lugar | Vara de cobre: melhor lugar | Vara de prata: melhor lugar | Vara de ouro: melhor lugar |
|---|---|---|---|---|
| Sem isca | 8 (+0.0%) | 19 (+0.0%) | 106 (+0.0%) | 334 (+0.0%) |
| Minhoca (1 réis) | 8 (-5.3%) | 19 (-2.3%) | 105 (-0.4%) | 333 (-0.1%) |
| Massa de fubá (2 réis) | 7 (-14.1%) | 19 (-0.4%) | 122 (+15.3%) | 239 (-28.3%) |
| Isca viva (3 réis) | 7 (-12.0%) | 24 (+25.7%) | 100 (-5.3%) | 297 (-11.1%) |
| Isca boa (25 réis) | -2 (-128.4%) | 12 (-39.5%) | 114 (+7.5%) | 304 (-9.0%) |
| Isca de tucunaré (40 réis) | 8 (+0.0%) | 19 (+0.0%) | 106 (+0.0%) | 334 (+0.0%) |
| Isca de fruta | 8 (-3.4%) | 20 (+4.9%) | 126 (+19.7%) | 240 (-28.0%) |

On silver in the home river the best available bait (massa) rises from 111.08 to 121.90 réis per energy
compared with c5930d684. The hypothetical fruit lure rises from 125.29 to 126.50.
The tucunaré lure activates only at the public river by day without rain. At Nível 24 with silver
it raises the return from 83.76 to 98.22 réis per energy after bait costs.

## Prizes: rare fish are rare and worth it

Each prize is valued at its rod's Nível using the farming reference above and the casual income interpolated
by `day` in `tools/crops/items-catalogue.ts`. The shipping box prices stored fish at collection, including
pending stock. Paid receipts and orders already drawn keep their recorded amounts.

| Peixe | Lugar, vara | 1 em N lances | Preço Comum | Energia de lavoura | Dias de renda (DAY) |
|---|---|---|---|---|---|
| Traíra | rio, bronze | 3 | 65 | 0.9 | 0.01 |
| Dourado | rio, bronze | 9 | 175 | 2.4 | 0.02 |
| Piabanha | estrada, bronze | 13 | 90 | 1.2 | 0.01 |
| Piranha | estrada, bronze | 27 | 70 | 1.0 | 0.01 |
| Pacu | rio, prata | 44 | 1800 | 3.3 | 0.02 |
| Pintado | rio, prata | 19 | 2000 | 3.7 | 0.02 |
| Tucunaré | estrada, prata | 99 | 4300 | 7.9 | 0.05 |
| Truta | estrada, prata | 6 | 500 | 0.9 | 0.01 |
| Matrinxã | rio, prata | 15 | 1900 | 3.5 | 0.02 |
| Piracanjuba | estrada, prata | 8 | 560 | 1.0 | 0.01 |
| Jaú | rio, prata | 75 | 4600 | 8.4 | 0.05 |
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
| Canivete | pode levar | sim |
| Tilápia | pode levar (de fora) | sim |
| Cará | pode levar | sim |
| Piau | soltar | sim |
| Curimba | pode levar | sim |
| Cascudo | soltar | sim |
| Bagre | pode levar | sim |
| Mandi | soltar | sim |
| Jeju | pode levar | sim |
| Sarapó | pode levar | sim |
| Traíra | pode levar | sim |
| Dourado | soltar | sim |
| Piabanha | soltar | sim |
| Piranha | pode levar | sim |
| Pacu | soltar | sim |
| Pintado | soltar | sim |
| Tucunaré | pode levar (de fora) | sim |
| Truta | pode levar (de fora) | sim |
| Matrinxã | pode levar | sim |
| Piracanjuba | soltar | sim |
| Jaú | pode levar | sim |
| Arraia | pode levar | — |
| Pirarucu | pode levar | — |

The design simulation assigns no sale value to released fish. Bronze still earns 18.54 réis per energy
and silver 83.30 at their best open spots, above the 15% floor. This models a future release rule.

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
