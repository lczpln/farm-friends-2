# Fishing: species, spots, rods, quality, baits, prices and XP

Status: **decided** by Lucas on 2026-12-06 except the last section: the 13 species (card), a bamboo rod to start that
needs no level, prices/rarity/difficulty/landing odds and XP ("Aprovado"), spots by biome with a public river,
quality from size, and baits ("Sim"), records, the weekly contest and the piracema ("Sim"). Still open: the two new
fight kinds.
Builds on `game-design.md` section 8 (rhythm minigame), `economy-balance.md` (rod tiers, fish dishes) and `levels.md`
(the pesca craft opens spots and fish). Numbers: `tools/fish/fish-catalogue.ts` (prints these tables; `--check`
asserts the rules below and runs as `tools/fish/fish-catalogue.test.ts`). Never hand-edit the tables: change the script and paste its output.

## Rules

- **Fishing is a side income, never the core.** With a player's best rod, the best spot open at the pesca level a
  casual player has at that rod's Nível pays 15–35 % of what farming pays per energy. At level 1 (bamboo rod) it pays
  more than the first crops: the river farm's head start.
- **Each rod tier is worth buying:** it opens fish that pay more, and the top tier draws big fish twice as often.
- **Harder fish escape more and pay more**, so a rare catch feels like a prize. Commons stay cheap: they are for the
  kitchen (peixe frito, moqueca), repairs and the fair's requests.
- **Quality is size.** A bigger fish of its species is a better quality; pesca level, bait and a perfect catch push
  the size up.
- **A home spot filters the pool.** The public river has a bit of everything; a farm's own spot has only its group,
  so its prize fish bite at least twice as often there.
- **Bait chooses fish, it does not multiply profit.**
- **The farm level (Nível) opens rods; the pesca craft (1–10) opens spots and fish** (`levels.md`).

## Rods

| Rod | Nível | Ring | Extra |
|---|---|---|---|
| Vara de bambu | 1 (start, free) | normal | the start (Lucas 2026-12-11: rods go bambu, bronze, prata, ouro) |
| Vara de bronze | 8 | +15 % | opens traíra, dourado |
| Vara de prata | 18 | +30 % | opens pacu, tucunaré, pintado, arraia |
| Vara de ouro | 30 | +45 % | opens pirarucu; big fish (80 cm+) bite 2× as often |

## Spots

| Spot | Pesca | Who fishes there |
|---|---|---|
| Rio do quintal | 1 | rio farms, in their own yard from day 1 |
| Rio da estrada | 1 | everyone: the public river on the map outside the farm, reached after the bridge repair. Mixes the river's fish with the corredeira's (from pesca 3) and the lagoa's (from pesca 5) |
| Corredeira | 3 | serra farms, on their own land |
| Lagoa | 5 | mata farms, on their own land |
| Barco do Seu Zeca | 7 | everyone, from the village dock; group boat for 2–4 players; Seu Zeca's letter at pesca 7. The pirarucu needs two at once |

A player can also fish at a friend's farm with the owner's ok: craft XP and farm XP as at home, and the fish belongs
to whoever caught it (it is not stealing). Campo farms have no water of their own and fish at the public river.

## Species

Weights are the odds at a spot, by day / by night (0 never bites then). At the public river, a fish of the corredeira
or the lagoa bites only from the pesca level shown. Price is at quality Comum. Fight kinds: `calm`, `deep`, `jump`,
`vanish`, `heavy` are the prototype's; `nibble` and `strike` are new. Each is a rhythm pattern (section "Minigame").

| Peixe | Raridade | Onde (dia / noite) | Briga | Dificuldade | Vara mínima | Tamanho | Preço Comum | Pesca XP extra |
|---|---|---|---|---|---|---|---|---|
| Lambari | comum | rio 40/10, estrada 40/15, corredeira 30/20 | calm | ★ | bambu | 8–15 cm | 6 | +0 |
| Tilápia | comum | rio 30/10, estrada 30/10, lagoa 30/15 | calm | ★ | bambu | 20–35 cm | 11 | +0 |
| Cará | comum | rio 10/5, estrada 10/5, lagoa 30/20 | nibble | ★ | bambu | 10–20 cm | 10 | +0 |
| Piau | comum | rio 20/15, estrada 20/15, corredeira 15/10, barco 25/15 | nibble | ★★ | bambu | 20–40 cm | 14 | +0.1 |
| Cascudo | comum | estrada 10/10 (pesca 3), corredeira 35/35 | deep | ★★ | bambu | 15–30 cm | 16 | +0.1 |
| Bagre | comum | rio 0/35, estrada 0/30, barco 0/30 | deep | ★★ | bambu | 30–60 cm | 18 | +0.1 |
| Mandi | comum | rio 0/25, estrada 0/20 | nibble | ★★ | bambu | 15–30 cm | 17 | +0.1 |
| Traíra | incomum | rio 2/3, estrada 2/3, lagoa 12/20 | strike | ★★★ | bronze | 30–60 cm | 65 | +0.3 |
| Dourado | raro | rio 1/0, estrada 1/0.5 (pesca 3), corredeira 3/1, barco 4/2 | jump | ★★★★ | bronze | 50–100 cm | 175 | +0.5 |
| Pacu | raro | estrada 3.8/3.8 (pesca 5), lagoa 5.5/5.5 | heavy | ★★★ | prata | 30–60 cm | 1200 | +0.3 |
| Tucunaré | raro | estrada 2.2/0.8 (pesca 5), lagoa 3.5/1.5 | strike | ★★★★ | prata | 30–70 cm | 2000 | +0.5 |
| Pintado | raro | barco 3/4 | heavy | ★★★★ | prata | 80–150 cm | 2000 | +0.5 |
| Arraia | muito raro | barco 0.6/1 | vanish | ★★★★★ | prata | 50–100 cm | 6200 | +0.8 |
| Pirarucu | lendário | barco 0.08/0.08 | heavy | ★★★★★ | ouro | 150–300 cm | 88000 | +0.8 |

Difficulty sets how unpredictable the fish's rhythm is (section "Minigame"). Tuned in play tests.

A fair player (40+, Normal) lands 95 % of ★ bites, 90 % ★★, 80 % ★★★, 65 % ★★★★ and 50 % ★★★★★; a wider ring divides
the escapes (ouro: a ★★★★★ fish escapes 34 % instead of 50 %).

## Quality = size

The old game's four qualities and price multipliers: Comum ×1, Bom ×1.25, Ótimo ×1.75, Perfeito ×2.5. Each landed fish
draws a size in its species' range; the size sets the quality. With no help the odds are the crops' 60/25/12/3 %.

- **Pesca level:** the craft's +3 % per level pushes the size up.
- **Bait:** massa de fubá and isca de fruta a little (+10 %), isca boa more (+30 %).
- **Perfect catch** (no miss, no tap on a feint in the rhythm fight): one quality higher. A fair player lands about 30 % this way.

Odds per landed fish, perfect catches counted:

| Pesca | Isca | Comum | Bom | Ótimo | Perfeito | Preço médio |
|---|---|---|---|---|---|---|
| 1 | Minhoca | 42% | 36% | 16% | 7% | ×1.31 |
| 1 | Massa de fubá | 40% | 36% | 17% | 7% | ×1.33 |
| 1 | Isca boa | 36% | 36% | 19% | 8% | ×1.36 |
| 5 | Minhoca | 40% | 36% | 17% | 7% | ×1.33 |
| 5 | Massa de fubá | 38% | 36% | 19% | 8% | ×1.35 |
| 5 | Isca boa | 34% | 36% | 21% | 9% | ×1.38 |
| 10 | Minhoca | 37% | 36% | 19% | 8% | ×1.36 |
| 10 | Massa de fubá | 35% | 36% | 20% | 9% | ×1.37 |
| 10 | Isca boa | 31% | 36% | 22% | 10% | ×1.41 |

Prices were lowered 20 % from the first pass so the 15–35 % rule holds with quality counted.

## What it pays: réis per energy (day / night)

A cast costs 2 energy. Pesca level in each column is a casual player's at that Nível (`economy-sim.ts`, mata casual:
pesca 2 at Nível 8, 5 at Nível 18, 8 at Nível 30; a rio farm runs 1–2 levels ahead). Quality counted, no bait.

| Lugar (pesca) | Vara de bambu (Nível 1) | Vara de bronze (Nível 8) | Vara de prata (Nível 18) | Vara de ouro (Nível 30) |
|---|---|---|---|---|
| Rio do quintal (1) | 6 / 9 | 7 / 10 | 7 / 10 | 8 / 10 |
| Rio da estrada (1) | 6 / 8 | 6 / 9 | 47 / 39 | 49 / 41 |
| Corredeira (3) | 7 / 7 | 10 / 9 | 10 / 9 | 13 / 10 |
| Lagoa (5) | 7 / 6 | 11 / 17 | 98 / 99 | 102 / 102 |
| Barco do Seu Zeca (7) | 8 / 10 | 18 / 13 | 153 / 136 | 410 / 350 |
| Lavoura no Nível da vara | 3 | 28 | 307 | 1370 |

The rule, at the best spot open at that pesca level (a friend's or the public one counts):

| Vara | Nível | Pesca | Melhor lugar aberto | Réis por energia | % da lavoura no nível | Pesca XP por energia |
|---|---|---|---|---|---|---|
| Vara de bambu | 1 | 1 | Rio do quintal (noite) | 8.8 | 294% | 0.38 |
| Vara de bronze | 8 | 2 | Rio do quintal (noite) | 9.7 | 35% | 0.39 |
| Vara de prata | 18 | 5 | Lagoa (noite) | 99.0 | 32% | 0.41 |
| Vara de ouro | 30 | 8 | Barco do Seu Zeca | 410.2 | 30% | 0.45 |

The home river stays a small steady income (better at night: bagre, mandi). A rio casual has about 1.7× the coins on
days 1–3 at the same level (PR 8's sim with these fish still passes its checks).

## Home spot or public river

With the vara de prata and pesca 5, the public river pays 15 % of farming and the lagoa 32 %. Prize fish, one catch in
N casts:

| Peixe | Pesqueiro de casa: 1 em N lances | Rio da estrada: 1 em N lances |
|---|---|---|
| Cascudo | Corredeira: 3 | 12 |
| Dourado | Rio do quintal: 148 | 162 |
| Pacu | Lagoa: 17 | 37 |
| Tucunaré | Lagoa: 32 | 74 |

The corredeira's own fish are commons and the dourado; serra farms' edge there is early access (pesca 3) and the
cascudo for the kitchen and repairs.

## Bait

Bait is never required: without it bites only come slower. Bait is spent only on a landed fish (losing a fish costs
nothing).

| Bait | Source | Draws | Size |
|---|---|---|---|
| Minhoca | found when tilling | normal wait | — |
| Massa de fubá | fubá from the monjolo | tilápia, piau, pacu ×1.5 | +10 % |
| Isca de fruta | any fruit | pacu ×1.6, piau ×1.5 | +10 % |
| Isca boa | Tia Lurdinha's fair, 60 réis | every ★★★+ fish ×1.5 | +30 % |

Réis per energy at each rod's best open spot, and the change against minhoca (bait price taken off):

| Isca | Vara de bambu: melhor lugar | Vara de bronze: melhor lugar | Vara de prata: melhor lugar | Vara de ouro: melhor lugar |
|---|---|---|---|---|
| Minhoca | 9 (+0%) | 10 (+0%) | 99 (+0%) | 410 (+0%) |
| Massa de fubá | 9 (+0%) | 10 (-1%) | 113 (+14%) | 319 (-22%) |
| Isca de fruta | 9 (+1%) | 10 (+0%) | 130 (+31%) | 319 (-22%) |
| Isca boa (60 réis) | -18 (-307%) | -17 (-275%) | 106 (+7%) | 509 (+24%) |

The isca boa loses money with the bamboo and iron rods and pays with the best one: a late-game item with one price.
A bait that draws commons can cost money at the boat (massa and fruta draw piau there).

## Prizes: rare fish are rare and worth it

Price of a ★★★+ fish in energy of farming at its rod's Nível, by rarity: incomum ~2, raro 4–7, muito raro ~20,
lendário ~65 (about three quarters of a day of a casual's income, before quality: a Perfeito pirarucu is ~1.8 days).

| Peixe | Lugar, vara | 1 em N lances | Preço Comum | Energia de lavoura | Dias de renda (DAY) |
|---|---|---|---|---|---|
| Traíra | lagoa, bronze | 7 | 65 | 2.3 | 0.02 |
| Dourado | barco, bronze | 10 | 175 | 6.2 | 0.06 |
| Pacu | lagoa, prata | 17 | 1200 | 3.9 | 0.04 |
| Tucunaré | lagoa, prata | 32 | 2000 | 6.5 | 0.07 |
| Pintado | barco, prata | 15 | 2000 | 6.5 | 0.07 |
| Arraia | barco, prata | 88 | 6200 | 20.2 | 0.21 |
| Pirarucu | barco, ouro | 385 | 88000 | 64.2 | 0.73 |

## XP

- **Farm XP (Nível):** as `levels.md`: 10 % of the newest seed's XP per energy, per energy spent casting. A rare
  catch gives no farm-XP bonus (Lucas, 2026-12-06): it already pays in réis, and a bonus would let fishers outlevel
  farmers.
- **Pesca XP:** `levels.md`'s 0.35 per energy, plus a bonus per catch by difficulty (species table), plus 10 the first
  time a species is caught (the fisher's album). On average 0.38–0.45 per energy. `levels.md`'s sim still passes
  with 0.50.

## Records and the weekly contest

- **Album:** keeps each player's biggest fish of each species (size in cm and its quality). The village board shows
  the server's record per species.
- **Concurso do Seu Zeca:** each Monday a species is drawn among those that bite at the public river, so no biome is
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

In the piracema fishing pays about half (best open spot: 22 % of farming with the iron rod, 17 % with steel and
tempered steel), still over the 15 % floor (`--check` asserts it).

## Minigame: rhythm

Decided (Lucas, 2026-12-07): the fight is the **rhythm** variant (C), replacing Aim. A ring shrinks toward a circle;
tap when it touches. Prototype: `docs/design/prototypes/pesca.html` (opens on Ritmo, Normal).

**One hook bar** (Lucas, 2026-12-07; no escape bar): it starts at a value set by the fish's stars, drains every
second, rises on a good tap and drops on a miss, a late tap (the ring passed) or a tapped feint. Full: the fish is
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
while the bar is at 50 % or more. Under 50 % every beat can be scored. At 50 % the worst case (a tapped feint plus one
beat's drain) leaves about 35 %, so a feint never ends a fight on its own.

"Fair player" is a model, not a measurement: a 40+ player who misses 9 % of beats at ★ up to 25 % at ★★★★★ (30 % on
the arraia's fading ring), lands half the rest perfect, and taps one feint in five. Under it a lambari takes about
8 s, a traíra 16 s, a pirarucu 25 s and a dourado (feints) 32 s. Tune with real play; the landing rates feed the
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
