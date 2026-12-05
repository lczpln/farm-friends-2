# Crops: real cycles and first balance pass

Status: research + **first-pass proposal** for balance (2026-12-05). Nothing here is decided until Lucas says so.
Design context: `docs/design/game-design.md` sections 6b (soil), 6c (trees), 6d (crops and pests).

Goal (Lucas): players start with the fastest crops and move to slower, more profitable ones. So the ladder follows
the **real** order from fastest to slowest, and profit per hour rises as crops get slower.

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
pauses (never dies); one full watering lasts about 6–36 h by weather and soil. Biome fit and season fit only speed
growth up or slow it down (e.g. ±15–25 %), they never lock a crop.

**How the numbers were made** (`python3 tools/crop-ladder.py` prints the table; change its constants and re-run):
- **Time:** real order kept; game times on a ladder of about ×1.6 per step, from 2 min (rabanete, the tutorial
  crop) to 72 h (café's first crop). Fast crops are for active play; from tomate on, a crop lasts a session gap
  or a night.
- **Profit per plot-hour** grows ×1.105 per step (120 → about 500 réis/h). Slower = more profit per hour,
  as asked.
- **Seed cost** ≈ 60 % of the harvest's profit, so a failed or stolen harvest hurts, but not too much.
- **XP** = 2 × minutes^0.8: XP per hour **falls** with slower crops (90 → 22 per hour). Result: active players
  level up with fast crops, and the slow crops pay the money. Each crop has a reason to be planted.
- **Waterings** = how many full waterings the crop needs, from the best case (36 h) to the worst (6 h); high-water
  crops dry ×0.7 faster, low-water ones ×1.3 slower.

Prices are base price at quality ★ (stars multiply later). Currency "réis" (provisional name, design 6f).

| Crop | Grow time | Unlock level | Seed | Sell / unit | Units | Profit / harvest | Profit / h | XP | XP / h | Waterings |
|---|---|---|---|---|---|---|---|---|---|---|
| Rabanete | 2 min | 1 | 2 | 2 | 3 | 4 | 120 | 3 | 90 | 1 |
| Alface | 5 min | 1 | 5 | 16 | 1 | 11 | 132 | 7 | 84 | 1 |
| Feijão | 10 min | 2 | 10 | 9 | 4 | 26 | 156 | 13 | 78 | 1 |
| Couve | 15 min | 3 | 20 | 20 | 3 | 40 | 160 | 17 | 68 | 1 |
| Melancia | 25 min | 5 | 35 | 105 | 1 | 70 | 168 | 26 | 62 | 1 |
| Cenoura | 40 min | 7 | 65 | 45 | 4 | 115 | 172 | 38 | 57 | 1 |
| Amendoim | 1 h | 9 | 110 | 60 | 5 | 190 | 190 | 53 | 53 | 1 |
| Girassol | 1.5 h | 11 | 180 | 480 | 1 | 300 | 200 | 73 | 49 | 1 |
| Milho | 2 h | 13 | 270 | 360 | 2 | 450 | 225 | 92 | 46 | 1 |
| Abóbora | 3 h | 15 | 440 | 1200 | 1 | 760 | 253 | 127 | 42 | 1 |
| Batata | 4 h | 18 | 650 | 430 | 4 | 1070 | 268 | 160 | 40 | 1 |
| Tomate | 6 h | 21 | 1100 | 580 | 5 | 1800 | 300 | 222 | 37 | 1–2 |
| Morango | 8 h | 24 | 1600 | 710 | 6 | 2660 | 332 | 279 | 35 | 1–2 |
| Batata-doce | 12 h | 27 | 2650 | 1750 | 4 | 4350 | 362 | 386 | 32 | 1–2 |
| Mandioca | 24 h | 30 | 5850 | 3100 | 5 | 9650 | 402 | 673 | 28 | 1–4 |
| Cana | 48 h | 34 | 13000 | 8600 | 4 | 21400 | 446 | 1171 | 24 | 2–8 |
| Café | 72 h | 38 | 21500 | 7150 | 8 | 35700 | 496 | 1620 | 22 | 2–12 |

**Trees** are not on this ladder: they come from the nursery (viveiro repair), take days of real time to the first
fruit (proposed: uva 3 days, jabuticaba 5, laranja 6, manga 7), then give a harvest every 1–2 days in their season,
with no new seed cost. Their value is the long tail, plus wood, shade and rain (6a, 6c).

## 4. Open questions for Lucas

1. **Ladder span:** 2 min → 72 h, 17 crops, unlocks up to level 38. Too long or too short at the top?
2. **Multi-pick crops** (couve, tomate, morango, café): harvest once and replant (simple, as in the table), or
   regrow after picking (e.g. 3 picks at half the time)? Regrow is more real but needs its own numbers.
3. **Fast crops and watering:** with watering required, a 2-minute rabanete is "plant, water, harvest" in one
   visit. Good as a tutorial; is it fine as a grind crop, or should the first crops be 5–10 min?
4. **XP vs money split** (fast = XP, slow = money): keep it?
5. **Seasons:** off-season slows growth (proposed −25 %); the greenhouse removes it (design 6d). Confirm the size.
6. Biome bonus size (proposed +15 % speed in its biome) and whether it also adds yield or quality.

Next step after Lucas's answers: put the table in `packages/shared` as crop data with a test that checks the
rules (profit/h rises along the ladder, XP/h falls, unlock levels ascend).

## 5. Sources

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
