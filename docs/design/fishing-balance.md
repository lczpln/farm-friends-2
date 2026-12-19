# Fishing: species, spots, rods, quality, baits, prices and XP

Status: **decided** by Lucas on 2026-12-06 except the last section: the 13 species (card), a bamboo rod to start that
needs no level, prices/rarity/difficulty/landing odds and XP ("Aprovado"), spots by biome with a public river,
quality from size, and baits ("Sim"), records, the weekly contest and the piracema ("Sim"). Still open: the two new
fight kinds.
Builds on `game-design.md` section 8 (rhythm minigame), `economy-balance.md` (rod tiers, fish dishes) and `levels.md`
(one Nível since #404: it opens rods and spots, and fishing feeds it). Numbers: `tools/fish/fish-catalogue.ts` (prints these tables; `--check`
asserts the rules below and runs as `tools/fish/fish-catalogue.test.ts`). Never hand-edit the tables: change the script and paste its output.

## Rules

- **Fishing is a side income, never the core.** With a player's best rod, the best spot open at that rod's Nível pays
  15–35 % of what farming pays per energy. At level 1 (bamboo rod) it pays
  more than the first crops: the river farm's head start.
- **Each rod tier is worth buying:** it opens fish that pay more, and the top tier draws big fish twice as often.
- **Harder fish escape more and pay more**, so a rare catch feels like a prize. Commons stay cheap: they are for the
  kitchen (peixe frito, moqueca), repairs and the fair's requests.
- **Quality is size.** Size sets the base quality. A perfect catch adds one step. Bait has no effect on either.
- **A home spot filters the pool.** The public river has a bit of everything; a farm's own spot has only its group,
  so its prize fish bite at least twice as often there.
- **Bait changes wait time or species weights.** Its return depends on the rod and spot.
- **The Nível opens rods and spots** (`levels.md`, #404: no pesca craft). Fishing gives Nível XP as side work, and
  the garden gives at least 2.35× its XP per energy.

## Rods

Ana sells bronze for 4,000 réis and silver for 30,000 réis. The bamboo rod is free. The gold rod and boat
remain in the model for #329, outside the beta shop. The current minimum-rod rules stay in place until #399.

| Rod | Nível | Ring | Extra |
|---|---|---|---|
| Vara de bambu | 1 (start, free) | normal | the start (Lucas 2026-12-11: rods go bambu, bronze, prata, ouro) |
| Vara de bronze | 12 | +15 % | opens traíra, dourado |
| Vara de prata | 24 | +30 % | opens pacu, tucunaré, pintado, arraia |
| Vara de ouro | 30 | +45 % | opens pirarucu; big fish (80 cm+) bite 2× as often |

## Spots

| Spot | Nível | Who fishes there |
|---|---|---|
| Rio do quintal | 1 | rio farms, in their own yard from day 1 |
| Rio da estrada | 18 | everyone: the public river on the map outside the farm, reached after the bridge repair (Nível 18, #275). Mixes the river's fish with the corredeira's and the lagoa's, all from the day it opens |
| Corredeira | 5 | serra farms, on their own land |
| Lagoa | 12 | mata farms, on their own land, with the vara de bronze |
| Barco da Ana | 30 | after the beta (#329): everyone, from the village dock; group boat for 2–4 players. The pirarucu needs two at once |

A player can also fish at a friend's farm with the owner's ok: Nível XP as at home, and the fish belongs
to whoever caught it (it is not stealing). Campo farms have no water of their own and fish at the public river, from Nível 18.

## Species

Weights are the odds at a spot, by day / by night (0 never bites then). At the public river, a fish of the corredeira
or the lagoa bites there as soon as the river opens (Nível 18). Price is at quality Comum. Fight kinds: `calm`, `deep`, `jump`,
`vanish`, `heavy` are the prototype's; `nibble` and `strike` are new. Each is a rhythm pattern (section "Minigame").

| Peixe | Raridade | Onde (dia / noite) | Briga | Dificuldade | Vara mínima | Tamanho | Preço Comum | XP extra ao pescar (× do lance) |
|---|---|---|---|---|---|---|---|---|
| Lambari | comum | rio 40/10, estrada 40/15, corredeira 30/20 | calm | ★ | bambu | 8–15 cm | 6 | +0 |
| Tilápia | comum | rio 30/10, estrada 30/10, lagoa 30/15 | calm | ★ | bambu | 20–35 cm | 11 | +0 |
| Cará | comum | rio 10/5, estrada 10/5, lagoa 30/20 | nibble | ★ | bambu | 10–20 cm | 10 | +0 |
| Piau | comum | rio 20/15, estrada 20/15, corredeira 15/10, barco 25/15 | nibble | ★★ | bambu | 20–40 cm | 14 | +0.1 |
| Cascudo | comum | estrada 10/10, corredeira 35/35 | deep | ★★ | bambu | 15–30 cm | 16 | +0.1 |
| Bagre | comum | rio 0/35, estrada 0/30, barco 0/30 | deep | ★★ | bambu | 30–60 cm | 18 | +0.1 |
| Mandi | comum | rio 0/25, estrada 0/20 | nibble | ★★ | bambu | 15–30 cm | 17 | +0.1 |
| Traíra | incomum | rio 2/3, estrada 2/3, lagoa 12/20 | strike | ★★★ | bronze | 30–60 cm | 65 | +0.3 |
| Dourado | raro | rio 1/0, estrada 1/0.5, corredeira 3/1, barco 4/2 | jump | ★★★★ | bronze | 50–100 cm | 175 | +0.5 |
| Pacu | raro | estrada 3.8/3.8, lagoa 5.5/5.5 | heavy | ★★★ | prata | 30–60 cm | 1800 | +0.3 |
| Tucunaré | raro | estrada 2.2/0.8, lagoa 3.5/1.5 | strike | ★★★★ | prata | 30–70 cm | 4300 | +0.5 |
| Pintado | raro | barco 3/4 | heavy | ★★★★ | prata | 80–150 cm | 2000 | +0.5 |
| Arraia | muito raro | barco 0.6/1 | vanish | ★★★★★ | prata | 50–100 cm | 6200 | +0.8 |
| Pirarucu | lendário | barco 0.08/0.08 | heavy | ★★★★★ | ouro | 150–300 cm | 88000 | +0.8 |

Difficulty sets how unpredictable the fish's rhythm is (section "Minigame"). Tuned in play tests.

A fair player (40+, Normal) lands 95 % of ★ bites, 90 % ★★, 80 % ★★★, 65 % ★★★★ and 50 % ★★★★★; a wider ring divides
the escapes (ouro: a ★★★★★ fish escapes 34 % instead of 50 %).

## Quality = size

The old game's four qualities and price multipliers: Comum ×1, Bom ×1.25, Ótimo ×1.75, Perfeito ×2.5. Each landed fish
draws a size in its species' range; the size sets the quality. With no help the odds are the crops' 60/25/12/3 %.

- **Perfect catch** (no miss, no tap on a feint in the rhythm fight): one quality higher. A fair player lands about 30 % this way.

Odds per landed fish, perfect catches counted:

| Isca | Comum | Bom | Ótimo | Perfeito | Preço médio |
|---|---|---|---|---|---|
| Sem isca | 42% | 36% | 16% | 7% | ×1.31 |
| Minhoca | 42% | 36% | 16% | 7% | ×1.31 |
| Massa de fubá | 42% | 36% | 16% | 7% | ×1.31 |
| Isca viva | 42% | 36% | 16% | 7% | ×1.31 |
| Isca boa | 42% | 36% | 16% | 7% | ×1.31 |
| Isca de tucunaré | 42% | 36% | 16% | 7% | ×1.31 |
| Isca de fruta | 42% | 36% | 16% | 7% | ×1.31 |

At Nível 24 the silver rod now competes with morango (#406). Lucas set pacu to 1,800 réis and tucunaré to 4,300
on 2026-12-18. With today's minimum rods, neither bites on bamboo or bronze. Recheck the income at each tier
when #399 changes which fish can bite.

## What it pays: réis per energy (day / night)

A cast costs 2 energy. These estimates include quality and use no bait. The spot's Nível is in brackets.
For the beta rods, `tools/crops/energy-sim.ts --table` gives the newest crop's profit divided by the cost of a
cycle. At Nível 12 girassol earns 220 / 3 ≈ 73 réis per energy. At Nível 24 morango earns 1,640 / 3 ≈ 547.
Gold retains the post-beta model's reference until the boat returns.

| Lugar (Nível) | Vara de bambu (Nível 1) | Vara de bronze (Nível 12) | Vara de prata (Nível 24) | Vara de ouro (Nível 30) |
|---|---|---|---|---|
| Rio do quintal (1) | 6 / 9 | 7 / 10 | 7 / 10 | 8 / 10 |
| Rio da estrada (18) | 6 / 8 | 7 / 10 | 77 / 57 | 79 / 59 |
| Corredeira (5) | 7 / 7 | 10 / 9 | 10 / 9 | 13 / 10 |
| Lagoa (12) | 7 / 6 | 11 / 17 | 167 / 153 | 171 / 157 |
| Barco da Ana (30) | 8 / 10 | 18 / 13 | 151 / 133 | 398 / 339 |
| Lavoura no Nível da vara | 3 | 73 | 547 | 1370 |

The rule, at the best spot open at the rod's Nível (a friend's or the public one counts):

| Vara | Nível | Melhor lugar aberto | Réis por energia | % da lavoura no nível | XP por energia (% da horta) |
|---|---|---|---|---|---|
| Vara de bambu | 1 | Rio do quintal (noite) | 8.8 | 294% | 37% |
| Vara de bronze | 12 | Lagoa (noite) | 16.9 | 23% | 38% |
| Vara de prata | 24 | Lagoa | 166.5 | 30% | 37% |
| Vara de ouro | 30 | Barco da Ana | 398.2 | 29% | 42% |

The home river stays a small steady income (better at night: bagre, mandi). A rio casual has about 1.7× the coins on
days 1–3 at the same level (PR 8's sim with these fish still passes its checks).

## Home spot or public river

With the vara de prata, the public river pays 14.04 % of farming (target 14–22 %) and the lagoa 30.44 %.
The table gives the average number of casts per prize fish.

| Peixe | Pesqueiro de casa: 1 em N lances | Rio da estrada: 1 em N lances |
|---|---|---|
| Cascudo | Corredeira: 3 | 12 |
| Dourado | Corredeira: 40 | 162 |
| Pacu | Lagoa: 17 | 37 |
| Tucunaré | Lagoa: 32 | 74 |

The corredeira's own fish are commons and the dourado; serra farms' edge there is early access (Nível 5) and the
cascudo for the kitchen and repairs.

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
| Sem isca | 9 (+0.0%) | 17 (+0.0%) | 167 (+0.0%) | 398 (+0.0%) |
| Minhoca (1 réis) | 8 (-5.2%) | 16 (-2.7%) | 166 (-0.3%) | 398 (-0.1%) |
| Massa de fubá (2 réis) | 8 (-11.8%) | 15 (-12.5%) | 169 (+1.6%) | 305 (-23.4%) |
| Isca viva (3 réis) | 9 (+0.0%) | 20 (+20.8%) | 148 (-10.9%) | 345 (-13.3%) |
| Isca boa (25 réis) | 9 (+0.0%) | 9 (-49.7%) | 208 (+24.6%) | 359 (-9.7%) |
| Isca de tucunaré (40 réis) | 9 (+0.0%) | 17 (+0.0%) | 263 (+58.0%) | 398 (+0.0%) |
| Isca de fruta | 9 (-0.5%) | 17 (+0.0%) | 199 (+19.5%) | 306 (-23.1%) |

On the lagoon the live bait raises bronze income by 20.8%. With silver the isca boa raises income by 24.6%
and the specialized tucunaré lure by 58.0%. The 15–35% farming-share target uses unbaited casts.
The post-beta boat has a different pool, where the narrower isca boa selection costs 9.7% in net income.

## Prizes: rare fish are rare and worth it

Each prize is valued at its rod's Nível using the farming reference above and the casual income interpolated
by `day` in `tools/crops/items-catalogue.ts`. The shipping box prices stored fish at collection, including
pending stock. Paid receipts and orders already drawn keep their recorded amounts.

| Peixe | Lugar, vara | 1 em N lances | Preço Comum | Energia de lavoura | Dias de renda (DAY) |
|---|---|---|---|---|---|
| Traíra | lagoa, bronze | 7 | 65 | 0.9 | 0.01 |
| Dourado | barco, bronze | 10 | 175 | 2.4 | 0.02 |
| Pacu | lagoa, prata | 17 | 1800 | 3.3 | 0.02 |
| Tucunaré | lagoa, prata | 32 | 4300 | 7.9 | 0.05 |
| Pintado | barco, prata | 15 | 2000 | 3.7 | 0.02 |
| Arraia | barco, prata | 88 | 6200 | 11.3 | 0.07 |
| Pirarucu | barco, ouro | 385 | 88000 | 64.2 | 0.73 |

## XP

One Nível (#404, owner 2026-12-17): all fishing XP goes to the Nível.
- **Each cast:** side work, 35 % of the newest seed's XP per energy, per energy spent casting (`levels.md`).
- **Each landed fish:** its difficulty's share of the cast's XP on top (species table: +0 to +0.8).
- **First of a species** (the fisher's album): the side XP of 10 energy, once.

On average 37–42 % of the garden's XP per energy (rule table); the garden stays at least 2.35× ahead.

## Records and the weekly contest

- **Album:** keeps each player's biggest fish of each species (size in cm and its quality). The village board shows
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
| Traíra | pode levar | sim |
| Dourado | soltar | sim |
| Pacu | soltar | sim |
| Tucunaré | pode levar (de fora) | sim |
| Pintado | soltar | — |
| Arraia | pode levar | — |
| Pirarucu | pode levar | — |

The piracema simulation assigns no sale value to released fish. At the best open spot, bronze still earns
23.16 % of farming and silver earns 18.09 % (98.94 réis per energy at the lagoa by day). Both clear the
15 % floor in `--check`.

## Minigame: rhythm

Decided (Lucas, 2026-12-07): the fight is the **rhythm** variant (C), replacing Aim. A ring shrinks toward a circle;
tap when it touches. Prototype: `docs/design/prototypes/pesca.html` (opens on Ritmo, Normal).

**One hook bar** (Lucas, 2026-12-07; no escape bar): it starts at a value set by the fish's stars, drains outside
feints, rises on a good tap and drops on a miss, a late tap (the ring passed) or a tapped feint. Full: the fish is
landed. Empty: the fish gets away. So missing a lot also loses faster.

| Stars | Starts at | Drains per second | Fair player lands (target) |
|---|---|---|---|
| ★ | 50 % | 2 % | ~100 % (95 %) |
| ★★ | 45 % | 3 % | ~100 % (90 %) |
| ★★★ | 35 % | 4.5 % | ~97 % (80 %) |
| ★★★★ | 30 % | 5.5 % | ~78 % (65 %) |
| ★★★★★ | 30 % | 5.5 % | ~50–60 % (50 %) |

A perfect tap adds what fills the rest of the bar in the fish's number of hits (lambari 4, pirarucu 7) plus one
beat's drain; a good tap adds 60 % of that; a miss takes 10 %.

**No unwinnable beat when the bar is low** (Lucas, 2026-12-07): a feint (red ring) or a strike's pause comes only
while the bar is at 50 % or more. Under 50 % every beat can be scored.

**Feints** freeze the drain for the whole beat. Let the red ring with the cream dash pass to keep the bar
and the perfect catch intact. Tapping it costs 10 percentage points once and breaks the perfect catch.
The first beat, the beat after a feint, fast doubles, paused strikes, fading rings and rings shorter than 750 ms
are always free of feints. On eligible beats the odds from one to five stars are 0%, 5%, 7%, 9% and 10%.
The dourado keeps its 25% chance. Rod upgrades widen the tap window without changing the pattern.

"Fair player" is a model, not a measurement: a 40+ player who misses 9 % of beats at ★ up to 25 % at ★★★★★ (30 % on
the arraia's fading ring), lands half the rest perfect, and taps one feint in five. Under it a lambari takes about
8 s, a traíra 16 s, a pirarucu 21 s and a dourado 18 s. Tune with real play; the landing rates feed the
catalogue's `LAND_RATE_BY_STARS`, which stays as decided until play tests say otherwise.

**Stars make the beat less predictable:** at each beat the tempo may change suddenly, more often and by more for
harder fish (no change at ★; 15 % of beats at ★★ up to 45 % at ★★★★★, tempo within ±12 % per star, 0.55–1.5× the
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
costs no bait or energy.

## Open

1. Rhythm numbers (tempo odds and spread per star, pattern odds, hook start/drain/gain/miss) are a first guess in
   the prototype: tune in play tests.
