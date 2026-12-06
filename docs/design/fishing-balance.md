# Fishing: species, spots, rods, prices and XP

Status: **proposal** (2026-12-06). Decided: the 13 species below (Lucas, card 2026-12-06), a bamboo rod to start that
needs no level (Lucas, 2026-12-06). Everything else here waits for Lucas's ok.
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
| Traíra | incomum | rio 3/12, lagoa 15/25 | strike | ★★★ | ferro | 30–60 cm | 40 | +0.3 |
| Dourado | raro | rio 2/0, corredeira 8/3, barco 8/5 | jump | ★★★★ | ferro | 50–100 cm | 50 | +0.5 |
| Pacu | raro | lagoa 6/6 | heavy | ★★★ | aco | 30–60 cm | 260 | +0.3 |
| Tucunaré | raro | lagoa 5/2 | strike | ★★★★ | aco | 30–70 cm | 380 | +0.5 |
| Pintado | raro | barco 8/12 | heavy | ★★★★ | aco | 80–150 cm | 650 | +0.5 |
| Arraia | muito raro | barco 3/5 | vanish | ★★★★★ | aco | 50–100 cm | 1100 | +0.8 |
| Pirarucu | lendário | barco 2/2 | heavy | ★★★★★ | temperado | 150–300 cm | 9000 | +0.8 |

Difficulty sets the minigame per fish: ★ calm and slow (the prototype's sardinha), ★★★ the bagre/dourado range,
★★★★★ narrower ring and fast or vanishing (arraia, pirarucu). Tuned in play tests.

## What it pays: réis per energy (day / night)

A cast costs 2 energy and lands 70 % of bites (`economy_sim.py`, PR 8).

| Lugar (pesca) | Bambu (Nível 1) | Ferro (Nível 8) | Aço (Nível 18) | Aço temperado (Nível 30) |
|---|---|---|---|---|
| Rio (1) | 4 / 7 | 5 / 8 | 5 / 8 | 5 / 8 |
| Corredeira (3) | 5 / 6 | 6 / 6 | 6 / 6 | 7 / 7 |
| Lagoa (5) | 5 / 4 | 6 / 8 | 20 / 19 | 20 / 19 |
| Barco do Seu Zeca (7) | 6 / 8 | 9 / 9 | 74 / 76 | 283 / 241 |
| Farming at that Nível | 3 | 28 | 307 | 1370 |

The river stays a small steady income (and the night is better: bagre, mandi); the lagoon and the boat grow with the
rod. The best spot pays 32 % (ferro), 25 % (aço) and 21 % (aço temperado) of farming at the rod's level.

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
