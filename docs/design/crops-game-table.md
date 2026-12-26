# Crops: game numbers for every crop

Status: **first-pass numbers** (2026-12-06) for every crop in `crops-catalogue.md`, made by
`pnpm exec tsx tools/crops/catalogue.ts beds|trees`. Change a rule in the script and re-run; never hand-edit a row.
Lucas (2026-12-06): the crop ladder is good; this file gives time, price, level and XP for everything else.

## How the numbers are made

- **The 17 ladder crops are the anchors** and keep their numbers (`crops-balance.md` section 3, repeated below).
- **Game time** of a new bed crop comes from its **real cycle** through one smooth curve (25 real days = 2 min,
  100 days = 1 h, 200 days = 8 h, 730 days = 18 h), so the real order holds and nothing passes the 18 h cap.
- **Profit per hour and unlock level** are read from the anchors at that game time, so a new crop earns like the
  anchor crops beside it, and slower still means more profit per hour. Rounding moves profit/h by up to ~10 %.
- **Price, seed and XP** use the ladder's formulas: seed ≈ 60 % of the profit, XP = 2 × minutes^0.8. Units per harvest
  by kind: leaves 2, roots and fruit 4, grain 5.
- **Several crops share a level.** That is the point: at each level the player picks among crops that fit their biome
  and season (off-season grows slower, design 6d), instead of one forced next crop.
- **Multi-pick crops** (quiabo, chuchu, pimenta, hortelã, cebolinha, ora-pro-nóbis…) are priced as one harvest until
  Lucas decides on regrowth (`crops-balance.md` open question 1).

## 1. Ladder crops (decided)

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
| Tomate | 4 h | 21 | 830 | 440 | 5 | 1370 | 343 | 160 | 40 | 1 |
| Morango | 4.25 h | 24 | 1000 | 440 | 6 | 1640 | 386 | 160 | 38 | 1–2 |
| Batata-doce | 4.5 h | 27 | 1060 | 690 | 4 | 1700 | 378 | 160 | 36 | 1 |
| Milho-pipoca | 5 h | 30 | 1080 | 570 | 5 | 1770 | 354 | 160 | 32 | 1 |
| Cebola | 5.25 h | 33 | 1100 | 490 | 6 | 1840 | 350 | 160 | 30 | 1 |
| Algodão | 5.5 h | 36 | 1170 | 770 | 4 | 1910 | 347 | 160 | 29 | 1 |

## 2. New bed crops

| Crop | Real cycle (d) | Game time | Level | Seed | Sell / unit | Units | Profit | Profit / h | XP | Water | Season | Biome |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Mostarda | 47 | 6 min | 1 | 6 | 9 | 2 | 12 | 120 | 8 | M | seca | any |
| Rúcula | 50 | 8 min | 2 | 10 | 15 | 2 | 20 | 150 | 11 | H | seca | rio |
| Abobrinha | 52 | 8 min | 2 | 10 | 7 | 4 | 18 | 135 | 11 | M | ambas | campo |
| Pepino | 52 | 8 min | 2 | 10 | 7 | 4 | 18 | 135 | 11 | H | águas | rio |
| Coentro | 55 | 8 min | 2 | 10 | 15 | 2 | 20 | 150 | 11 | M | águas | any |
| Nabo | 55 | 8 min | 2 | 10 | 7 | 4 | 18 | 135 | 11 | M | seca | any |
| Manjericão | 60 | 10 min | 3 | 15 | 20 | 2 | 25 | 150 | 13 | M | águas | any |
| Agrião | 65 | 10 min | 3 | 15 | 20 | 2 | 25 | 150 | 13 | H | seca | rio |
| Almeirão | 65 | 10 min | 3 | 15 | 20 | 2 | 25 | 150 | 13 | M | seca | any |
| Beterraba | 65 | 10 min | 3 | 15 | 10 | 4 | 25 | 150 | 13 | M | ambas | serra |
| Ervilha | 65 | 10 min | 3 | 15 | 10 | 4 | 25 | 150 | 13 | M | seca | serra |
| Maxixe | 65 | 10 min | 3 | 15 | 10 | 4 | 25 | 150 | 13 | M | águas | campo |
| Salsa | 65 | 10 min | 3 | 15 | 20 | 2 | 25 | 150 | 13 | M | seca | any |
| Vagem | 65 | 10 min | 3 | 15 | 10 | 4 | 25 | 150 | 13 | M | águas | any |
| Espinafre | 70 | 12 min | 3 | 20 | 25 | 2 | 30 | 150 | 15 | H | seca | rio |
| Feijão-de-corda | 70 | 12 min | 3 | 20 | 10 | 5 | 30 | 150 | 15 | L | águas | campo |
| Hortelã | 75 | 15 min | 4 | 25 | 30 | 2 | 35 | 140 | 17 | H | ambas | rio |
| Painço | 75 | 15 min | 4 | 15 | 10 | 5 | 35 | 140 | 17 | L | safrinha | campo |
| Quiabo | 75 | 15 min | 4 | 25 | 15 | 4 | 35 | 140 | 17 | M | águas | campo |
| Taioba | 85 | 25 min | 6 | 45 | 55 | 2 | 65 | 156 | 26 | H | águas | mata |
| Cebolinha | 90 | 30 min | 7 | 55 | 70 | 2 | 85 | 170 | 30 | M | ambas | any |
| Gergelim | 90 | 30 min | 7 | 40 | 25 | 5 | 85 | 170 | 30 | L | águas | campo |
| Amaranto | 95 | 45 min | 9 | 90 | 50 | 5 | 160 | 213 | 42 | L | safrinha | campo |
| Brócolis | 95 | 45 min | 9 | 100 | 130 | 2 | 160 | 213 | 42 | M | ambas | serra |
| Chuchu | 95 | 45 min | 9 | 100 | 65 | 4 | 160 | 213 | 42 | H | águas | rio |
| Jiló | 95 | 45 min | 9 | 100 | 65 | 4 | 160 | 213 | 42 | M | águas | campo |
| Milheto | 95 | 45 min | 9 | 90 | 50 | 5 | 160 | 213 | 42 | L | águas | campo |
| Couve-flor | 100 | 1 h | 11 | 140 | 180 | 2 | 220 | 220 | 53 | M | ambas | serra |
| Repolho | 100 | 1 h | 11 | 140 | 180 | 2 | 220 | 220 | 53 | M | ambas | serra |
| Ora-pro-nóbis | 105 | 1.25 h | 12 | 180 | 240 | 2 | 300 | 240 | 63 | L | águas | campo |
| Pimenta | 105 | 1.25 h | 12 | 180 | 120 | 4 | 300 | 240 | 63 | M | águas | campo |
| Arroz | 110 | 1.5 h | 13 | 220 | 120 | 5 | 380 | 253 | 73 | H | águas | rio |
| Berinjela | 110 | 1.5 h | 13 | 220 | 150 | 4 | 380 | 253 | 73 | M | águas | campo |
| Grão-de-bico | 110 | 1.5 h | 13 | 220 | 120 | 5 | 380 | 253 | 73 | M | seca | campo |
| Lentilha | 110 | 1.5 h | 13 | 220 | 120 | 5 | 380 | 253 | 73 | L | seca | serra |
| Pimentão | 110 | 1.5 h | 13 | 220 | 150 | 4 | 380 | 253 | 73 | M | águas | campo |
| Sorgo | 110 | 1.5 h | 13 | 220 | 120 | 5 | 380 | 253 | 73 | L | safrinha | campo |
| Trigo | 110 | 1.5 h | 13 | 220 | 120 | 5 | 380 | 253 | 73 | H | seca | campo |
| Cevada | 115 | 1.75 h | 14 | 290 | 150 | 5 | 460 | 263 | 83 | H | seca | serra |
| Ervilha seca | 115 | 1.75 h | 14 | 290 | 150 | 5 | 460 | 263 | 83 | M | seca | serra |
| Aveia | 120 | 2 h | 15 | 350 | 180 | 5 | 550 | 275 | 92 | M | seca | serra |
| Mamona | 120 | 2 h | 15 | 350 | 180 | 5 | 550 | 275 | 92 | L | águas | campo |
| Soja | 125 | 2.5 h | 17 | 420 | 230 | 5 | 730 | 292 | 110 | M | águas | campo |
| Cará-do-ar | 135 | 3 h | 18 | 560 | 370 | 4 | 920 | 307 | 127 | M | águas | mata |
| Linhaça | 135 | 3 h | 18 | 530 | 290 | 5 | 920 | 307 | 127 | L | seca | serra |
| Milho-pipoca | 140 | 3.5 h | 20 | 660 | 360 | 5 | 1140 | 326 | 144 | M | águas | campo |
| Quinoa | 145 | 3.5 h | 20 | 660 | 360 | 5 | 1140 | 326 | 144 | L | safrinha | campo |
| Cebola | 150 | 4 h | 21 | 830 | 550 | 4 | 1370 | 342 | 160 | M | seca | serra |
| Algodão | 155 | 4 h | 21 | 830 | 550 | 4 | 1370 | 342 | 160 | M | águas | campo |
| Alho | 165 | 5 h | 23 | 1100 | 730 | 4 | 1820 | 364 | 192 | M | seca | serra |
| Cará | 165 | 5 h | 23 | 1100 | 730 | 4 | 1820 | 364 | 192 | M | seca | rio |
| Inhame | 165 | 5 h | 23 | 1100 | 730 | 4 | 1820 | 364 | 192 | H | águas | rio |
| Araruta | 200 | 8 h | 27 | 2100 | 1400 | 4 | 3500 | 438 | 279 | L | águas | campo |
| Cúrcuma | 270 | 10 h | 30 | 2800 | 1900 | 4 | 4800 | 480 | 334 | H | águas | mata |
| Gengibre | 270 | 10 h | 30 | 2800 | 1900 | 4 | 4800 | 480 | 334 | H | águas | mata |
| Mandioquinha | 330 | 11 h | 32 | 3500 | 2300 | 4 | 5700 | 518 | 360 | M | seca | serra |

## 3. Trees, vines and perennials

The table below preserves the initial catalogue estimates. For grape, jabuticaba, orange and mango,
[the implemented orchard](frutiferas.md) supersedes them. The fair sells saplings, the repaired nursery
converts one fruit into a sapling, and off-season harvest intervals triple.

The original model assumes harvests every 1–3 days during the species' actual Brazilian season.
- **First fruit** in game days = 1 + 1.5 × real years (capped at 14 days); **level** = 6 + 4 × real years.
- **Harvest every** 1 day (fruits all year), 2 days (2+ crops a year) or 3 days (one crop a year), 6 fruits each.
- **Value:** a tree earns half of what one plot earns a casual player per day at its level, in réis and in XP: no
  seed, no energy, it harvests itself in season, but it takes a tile and days to start. **Seedling** = 3 harvests.

| Tree | Real first fruit (yr) | Game first fruit | Level | Seedling | Harvest every | Fruit / unit | Units | XP / harvest | Season (real months) | Biome |
|---|---|---|---|---|---|---|---|---|---|---|
| Maracujá | 0.6 | 2 d | 8 | 450 | 1 d | 25 | 6 | 72 | Dec–Jul | rio |
| Acerola | 0.7 | 2 d | 9 | 1250 | 2 d | 70 | 6 | 168 | Oct–Apr | campo |
| Mamão | 0.75 | 2 d | 9 | 630 | 1 d | 35 | 6 | 84 | all year | rio |
| Banana | 1.1 | 3 d | 10 | 720 | 1 d | 40 | 6 | 95 | all year | rio |
| Abacaxi | 1.3 | 3 d | 11 | 3250 | 3 d | 180 | 6 | 317 | Nov–Feb | campo |
| Amora | 1.5 | 3 d | 12 | 3950 | 3 d | 220 | 6 | 376 | Nov–Jan | serra |
| Caju | 1.5 | 3 d | 12 | 3950 | 3 d | 220 | 6 | 376 | Aug–Dec | campo |
| Figo | 1.5 | 3 d | 12 | 3950 | 3 d | 220 | 6 | 376 | Nov–Feb | serra |
| Carambola | 1.75 | 4 d | 13 | 3600 | 2 d | 200 | 6 | 293 | Jan–Apr, Jun–Aug | rio |
| Pitaya | 1.75 | 4 d | 13 | 3600 | 2 d | 200 | 6 | 293 | Dec–Apr | campo |
| Uva | 1.75 | 4 d | 13 | 3600 | 2 d | 200 | 6 | 293 | Dec–Feb, Jul–Aug | serra |
| Goiaba | 2 | 4 d | 14 | 3950 | 2 d | 220 | 6 | 330 | Jan–Apr | campo |
| Ameixa | 2.5 | 5 d | 16 | 7550 | 3 d | 420 | 6 | 620 | Nov–Jan | serra |
| Araticum | 2.5 | 5 d | 16 | 7550 | 3 d | 420 | 6 | 620 | Feb–Mar | campo |
| Araçá | 2.5 | 5 d | 16 | 7550 | 3 d | 420 | 6 | 620 | Oct–Dec | campo |
| Atemoia | 2.5 | 5 d | 16 | 7550 | 3 d | 420 | 6 | 620 | Mar–Jun | campo |
| Cacau | 2.5 | 5 d | 16 | 5050 | 2 d | 280 | 6 | 413 | Oct–Mar, May–Sep | mata |
| Coco | 2.5 | 5 d | 16 | 2500 | 1 d | 140 | 6 | 207 | all year | rio |
| Fruta-do-conde | 2.5 | 5 d | 16 | 7550 | 3 d | 420 | 6 | 620 | Feb–Apr | campo |
| Graviola | 2.5 | 5 d | 16 | 7550 | 3 d | 420 | 6 | 620 | Apr–Sep | campo |
| Limão | 2.5 | 5 d | 16 | 2500 | 1 d | 140 | 6 | 207 | all year | campo |
| Mexerica | 2.5 | 5 d | 16 | 7550 | 3 d | 420 | 6 | 620 | Apr–Aug | serra |
| Mirtilo | 2.5 | 5 d | 16 | 7550 | 3 d | 420 | 6 | 620 | Sep–Dec | serra |
| Nêspera | 2.5 | 5 d | 16 | 7550 | 3 d | 420 | 6 | 620 | Jun–Sep | serra |
| Pitanga | 2.5 | 5 d | 16 | 5050 | 2 d | 280 | 6 | 413 | Sep–Nov, Feb–Mar | mata |
| Pêssego | 2.5 | 5 d | 16 | 7550 | 3 d | 420 | 6 | 620 | Oct–Dec | serra |
| Cupuaçu | 3 | 6 d | 18 | 10500 | 3 d | 580 | 6 | 765 | Jan–Apr | mata |
| Abacate | 3.5 | 6 d | 20 | 14000 | 3 d | 770 | 6 | 895 | Feb–Sep | serra |
| Açaí | 3.5 | 6 d | 20 | 14000 | 3 d | 770 | 6 | 895 | Jul–Dec | rio |
| Caqui | 3.5 | 6 d | 20 | 14000 | 3 d | 770 | 6 | 895 | Mar–Jul | serra |
| Jabuticaba | 3.5 | 6 d | 20 | 9200 | 2 d | 510 | 6 | 597 | Sep–Nov | mata |
| Maçã | 3.5 | 6 d | 20 | 14000 | 3 d | 770 | 6 | 895 | Jan–Apr | serra |
| Pera | 3.5 | 6 d | 20 | 14000 | 3 d | 770 | 6 | 895 | Dec–Feb | serra |
| Laranja | 4 | 7 d | 22 | 12500 | 2 d | 690 | 6 | 718 | Feb–Jun, Sep–Dec | campo |
| Lichia | 4 | 7 d | 22 | 19000 | 3 d | 1050 | 6 | 1078 | Dec–Jan | serra |
| Manga | 4 | 7 d | 22 | 19000 | 3 d | 1050 | 6 | 1078 | Oct–Jan | campo |
| Baru | 4.5 | 8 d | 24 | 24500 | 3 d | 1350 | 6 | 1331 | Sep–Oct | campo |
| Cagaita | 4.5 | 8 d | 24 | 24500 | 3 d | 1350 | 6 | 1331 | Sep–Oct | campo |
| Macadâmia | 4.5 | 8 d | 24 | 24500 | 3 d | 1350 | 6 | 1331 | Feb–Jul | serra |
| Mangaba | 4.5 | 8 d | 24 | 24500 | 3 d | 1350 | 6 | 1331 | Jul–Jan | campo |
| Noz-pecã | 4.5 | 8 d | 24 | 24500 | 3 d | 1350 | 6 | 1331 | Mar–Jun | serra |
| Jaca | 5 | 8 d | 26 | 28000 | 3 d | 1550 | 6 | 1280 | Dec–Apr | mata |
| Pequi | 6.5 | 11 d | 32 | 34000 | 3 d | 1900 | 6 | 1173 | Oct–Feb | campo |
| Buriti | 7.5 | 12 d | 36 | 45000 | 3 d | 2500 | 6 | 1069 | Oct–Mar | rio |
| Jatobá | 10 | 14 d | 45 | 45000 | 3 d | 2500 | 6 | 1069 | Sep–Nov | campo |

## 4. Not priced here

- **Soil crops** (crotalária, mucuna, feijão-de-porco, feijão-guandu): no sale value; they rest a plot and give
  "folha" back (design 6b). Proposed: seed 20, game time 1–2 h, +1 soil food step; numbers with the soil system.
- **Feed** (capim-elefante, alfafa; milheto, sorgo and aveia also as feed): priced in the animals thread
  ("Balancear preços de animais e itens"), which also prices processed goods (farinha, fubá, polvilho, óleo, pano).
