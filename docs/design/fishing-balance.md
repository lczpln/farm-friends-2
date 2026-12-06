# Fishing: species, spots, rods, prices and XP

Status: **proposal** (2026-12-06; second pass in the thread "Balancear a pesca"). Decided: the 13 species below
(Lucas, card 2026-12-06), a bamboo rod to start that needs no level (Lucas, 2026-12-06), and (Lucas, 2026-12-06)
prices, rarity, difficulty and landing odds as in the tables below, plus the XP section. Spots, baits, records,
piracema and the new fight kinds still wait for Lucas's ok.
Builds on `game-design.md` section 8 (Aim minigame), `economy-balance.md` (rod tiers, bait price, fish dishes) and
`levels.md` (the pesca craft opens spots and fish). Numbers: `tools/fish/fish_catalogue.py` (prints these tables;
`--check` asserts the rules below).

## Rules

- **Fishing is a side income, never the core.** With a player's best rod, the best spot pays 15–35 % of what farming
  pays per energy at the level that rod unlocks. At the very start (bamboo rod, level 1) it pays more than the first
  crops: that is the river biome's advantage.
- **Each rod tier is worth buying:** it opens fish that pay more, and the top tier draws big fish twice as often.
- **Harder and rarer pays more**, so a rare catch feels like a prize. Commons stay cheap: they are for the
  kitchen (peixe frito, moqueca), repairs and the fair's requests.
- **The farm level (Nível) opens rods; the pesca craft (1–10) opens spots** (`levels.md`: a craft gates only content
  inside its own activity).

## Rods

| Rod | Nível | Ring | Extra |
|---|---|---|---|
| Vara de bambu | 1 (start, free) | normal | replaces PR 7's "madeira" tier for the rod |
| Vara de ferro | 8 | +15 %, casts farther | opens traíra, dourado |
| Vara de aço | 18 | +30 % | opens pacu, tucunaré, pintado, arraia |
| Vara de aço temperado | 30 | +45 % | opens pirarucu; big fish (80 cm+) bite 2× as often |

## Spots (pesca craft level)

| Spot | Pesca | Where |
|---|---|---|
| Rio | 1 | river farms from day 1 (own yard); everyone after the bridge repair |
| Corredeira | 3 | serra streams |
| Lagoa | 5 | mata lagoon |
| Barco do Seu Zeca | 7 | group boat on the big river, 2–4 players; the pirarucu needs two at once |

Open: where a farm of another biome reaches the corredeira and the lagoa (village wild areas by biome region, with
the fishing map).

## Species

Weights are the odds at a spot, by day / by night (a weight of 0 never bites then). Price is at quality ★ (stars
multiply later, as crops). Fight kinds: `calm`, `deep`, `jump`, `vanish`, `heavy` are the prototype's; `nibble`
(short steps back and forth) and `strike` (sudden bursts) are new and need the minigame.

| Peixe | Raridade | Onde (dia / noite) | Briga | Dificuldade | Vara mínima | Tamanho | Preço ★ | Pesca XP extra |
|---|---|---|---|---|---|---|---|---|
| Lambari | comum | rio 40/10, corredeira 30/20 | calm | ★ | bambu | 8–15 cm | 8 | +0 |
| Tilápia | comum | rio 30/10, lagoa 30/15 | calm | ★ | bambu | 20–35 cm | 14 | +0 |
| Cará | comum | rio 10/5, lagoa 30/20 | nibble | ★ | bambu | 10–20 cm | 12 | +0 |
| Piau | comum | rio 20/15, corredeira 15/10, barco 25/15 | nibble | ★★ | bambu | 20–40 cm | 18 | +0.1 |
| Cascudo | comum | corredeira 35/35 | deep | ★★ | bambu | 15–30 cm | 20 | +0.1 |
| Bagre | comum | rio 0/35, barco 0/30 | deep | ★★ | bambu | 30–60 cm | 24 | +0.1 |
| Mandi | comum | rio 0/25 | nibble | ★★ | bambu | 15–30 cm | 22 | +0.1 |
| Traíra | incomum | rio 2/3, lagoa 12/20 | strike | ★★★ | ferro | 30–60 cm | 80 | +0.3 |
| Dourado | raro | rio 1/0, corredeira 3/1, barco 4/2 | jump | ★★★★ | ferro | 50–100 cm | 220 | +0.5 |
| Pacu | raro | lagoa 4/4 | heavy | ★★★ | aco | 30–60 cm | 1500 | +0.3 |
| Tucunaré | raro | lagoa 3/1 | strike | ★★★★ | aco | 30–70 cm | 2500 | +0.5 |
| Pintado | raro | barco 3/4 | heavy | ★★★★ | aco | 80–150 cm | 2500 | +0.5 |
| Arraia | muito raro | barco 0.6/1 | vanish | ★★★★★ | aco | 50–100 cm | 7700 | +0.8 |
| Pirarucu | lendário | barco 0.08/0.08 | heavy | ★★★★★ | temperado | 150–300 cm | 110000 | +0.8 |

Difficulty sets the minigame per fish: ★ calm and slow (the prototype's sardinha), ★★★ the bagre/dourado range,
★★★★★ narrower ring and fast or vanishing (arraia, pirarucu). Tuned in play tests.

## What it pays: réis per energy (day / night)

A cast costs 2 energy. A fair player (40+, Normal) lands 95 % of ★ bites, 90 % ★★, 80 % ★★★, 65 % ★★★★ and 50 %
★★★★★; a wider ring divides the escapes (aço temperado: a ★★★★★ fish escapes 34 % instead of 50 %).

| Lugar (pesca) | Vara de bambu (Nível 1) | Vara de ferro (Nível 8) | Vara de aço (Nível 18) | Vara de aço temperado (Nível 30) |
|---|---|---|---|---|
| Rio (quintal do rio ou ponte) (1) | 6 / 9 | 7 / 10 | 7 / 10 | 8 / 10 |
| Corredeira (3) | 7 / 7 | 9 / 8 | 10 / 9 | 12 / 10 |
| Lagoa (5) | 6 / 6 | 11 / 16 | 77 / 72 | 79 / 74 |
| Barco do Seu Zeca (7) | 8 / 10 | 18 / 13 | 144 / 128 | 381 / 324 |
| Lavoura no Nível da vara | 3 | 28 | 307 | 1370 |

**The rule is measured where the player can fish:** a casual player reaching the rod's Nível has about pesca 2 at
Nível 8, 5 at Nível 18 and 8 at Nível 30 (`economy_sim.py`, mata casual; a rio farm runs 1–2 pesca levels ahead).
So the vara de aço's spot is the lagoa, not the boat:

| Vara | Nível | Pesca | Melhor lugar aberto | Réis por energia | % da lavoura no nível | Pesca XP por energia |
|---|---|---|---|---|---|---|
| Vara de bambu | 1 | 1 | rio (noite) | 8.8 | 293 % | 0.38 |
| Vara de ferro | 8 | 2 | rio (noite) | 9.6 | 34 % | 0.39 |
| Vara de aço | 18 | 5 | lagoa | 76.7 | 25 % | 0.38 |
| Vara de aço temperado | 30 | 8 | barco | 380.6 | 28 % | 0.45 |

The river stays a small steady income (better at night: bagre, mandi). At level 1 it pays more than the first crops:
that is the river farm's head start (PR 8's sim with these fish still passes its checks; a rio casual has about 1.7×
the coins on days 1–3, the same level).

## Prizes: rare fish are rare and worth it

Price of a ★★★+ fish = energy of farming at its rod's Nível, by rarity: incomum ~3, raro 5–8, muito raro ~25,
lendário ~80 (about one day of a casual's income). Odds keep each spot inside the 15–35 % rule.

| Peixe | Lugar, vara | 1 em N lances | Preço ★ | Energia de lavoura | Dias de renda (DAY) |
|---|---|---|---|---|---|
| Traíra | lagoa, ferro | 7 | 80 | 2.9 | 0.03 |
| Dourado | barco, ferro | 10 | 220 | 7.9 | 0.08 |
| Pacu | lagoa, aco | 23 | 1500 | 4.9 | 0.05 |
| Tucunaré | lagoa, aco | 36 | 2500 | 8.1 | 0.08 |
| Pintado | barco, aco | 15 | 2500 | 8.1 | 0.08 |
| Arraia | barco, aco | 88 | 7700 | 25.1 | 0.26 |
| Pirarucu | barco, temperado | 385 | 110000 | 80.3 | 0.92 |

## XP

- **Farm XP (Nível):** as `levels.md`: 10 % of the newest seed's XP per energy, per energy spent casting.
- **Pesca XP:** `levels.md`'s 0.35 per energy, plus a bonus per catch by difficulty (table above), plus 10 the first
  time a species is caught (the fisher's album). On average 0.38–0.49 per energy. `levels.md`'s sim still passes
  with 0.50 (rio non-stop reaches pesca 10 on day 10, its floor; casual day 22).

## Bait

| Bait | Source | Effect |
|---|---|---|
| Minhoca | found when tilling | normal odds |
| Massa de fubá | fubá from the monjolo | tilápia, piau, pacu ×1.5 |
| Isca de fruta | any fruit | pacu ×3, piau ×1.5 |
| Isca boa | fair, 40 réis × rod tier | every ★★★+ fish ×1.5 |

## Open

1. Where farms of each biome reach the corredeira and the lagoa (fishing map).
2. Records by size (the size column) for the album and a weekly village contest.
3. Seasons (piracema: some fish rest Nov–Feb, as the real closed season) — later, with the weather.
