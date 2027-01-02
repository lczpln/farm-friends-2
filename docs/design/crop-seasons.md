# Crop seasons

Status: **direction decided** (Lucas, 2026-12-06); numbers are proposals until playtests.
Builds on `crops-balance.md` (the crop ladder and its sims), `game-design.md` 6a (weather), 6b (soil), 6d (crops and
pests), `economy-balance.md` (greenhouse, fruit trees) and `fishing-balance.md` (piracema).
Code: the game's rules are in `packages/shared/src/seasons/` (monthly climate table, speed formula, the farm's growth
speed) and each crop's `climate` in `items/crops.ts`; `tools/crops/seasons.ts` reads them for the sims, and
`tools/crops/season-sim.ts` runs the sim and `--check`.

## 1. Decisions

- **Crops grow in real time.** No in-game day clock (Lucas, 2026-12-06).
- **Seasons follow the real calendar:** **águas** Oct–Mar (hot, wet) and **seca** Apr–Sep (mild, dry), as in
  Minas Gerais. This is the same calendar as the weather sim (6a), the piracema (Nov–Feb) and Festa Junina (June).
  A short game year (7 or 14-day seasons) was weighed and dropped: it would cut the game loose from the real date.
- **Something new every month** keeps a 6-month season from going stale (section 4).
- **No crop is locked to its season.** The season is not a rule. It comes out of the climate:
  1. **The weather sets the speed.** Each crop has a temperature range and may dislike rain. Growth speed comes
     from how well the biome's weather fits that range. Each biome ends up with its own seasons: lettuce struggles
     in a campo summer but does well in the cold serra.
  2. **Off season, the plant suffers in natural ways.** Fungus in the rain, aphids in the drought, frost in a serra
     winter, all from the existing pest and frost rules. **Nothing dies**, as with dry plots and pests (6d). Growth
     never drops below **three quarters of the speed**, a third more time at most (Lucas 2027-01-02, "Até um terço a mais"; half speed until then).
  3. **Quality:** a crop growing below 0.875 speed is capped at ★★.
  4. **Ways around the season:** shade cloth or a tree's shade, mulch (soil, 6b), the bica (waters by itself) and
     the greenhouse, which removes the climate penalty.
  5. **Off-season goods pay more:** the "Procura-se" board asks for what is missing in the season, and greenhouse
     goods get a bonus over the fixed shop price (design 6f: demand only adds bonuses).
  6. **Varieties as content:** a "summer carrot" (cv. Brasília is real) unlocked later stretches a crop's season.
     They give the endless Nível something new without new mechanics.
  7. **Tio Cedinho's almanac:** a letter at the start of each season, and the fair sells that season's seeds.

## 2. When each idea arrives

| Milestone | What comes in |
|---|---|
| M2 (offline farm loop) | 1 as a **monthly climate table per biome** (section 3), 3 (stars are in M2) |
| M4 (village) | 5 (Procura-se, off-season bonus), 7 (almanac letter, season seeds at the fair) |
| F4 (#303) | 1 in full: the weather cell's real temperature and rain replace the table; frost from the weather (pests stay out of the beta) |
| Later | 4 (greenhouse is a level-25 repair; shade cloth and mulch come with soil), 6 (varieties) |

## 3. The M2 model

Until the weather sim runs in the game, each biome has a mean temperature and a wet/dry character per real month
(`seasons.ts`, Minas-like; serra about 1,200 m, campo the hot cerrado side):

| Biome | Jan | Feb | Mar | Apr | May | Jun | Jul | Aug | Sep | Oct | Nov | Dec | Wet months |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| rio | 24 | 24 | 24 | 23 | 21 | 19 | 19 | 20 | 22 | 23 | 23 | 24 | Oct–Mar |
| mata | 23 | 23 | 23 | 21 | 19 | 18 | 17 | 18 | 20 | 21 | 22 | 23 | Oct–Apr |
| serra | 21 | 21 | 20 | 19 | 17 | 15 | 15 | 16 | 18 | 19 | 20 | 21 | Oct–Mar |
| campo | 25 | 25 | 25 | 24 | 22 | 21 | 21 | 23 | 25 | 26 | 25 | 25 | Nov–Mar |

**Speed** = 1 inside the crop's range, minus 0.0625 per °C outside it, × 0.875 in a wet month for a crop that
dislikes rain (a stand-in for fungus until M6 pests), and never below 0.75. All of it is half of what the weather cost before 2027-01-02, and the star cap's 0.875 is the same weather as its old 0.75. Speed is read for the current Brazil month while the crop grows (a crop planted at the end of March keeps growing in
April at April's speed); the game sums each month's wet time at that month's speed. **Star cap** (Lucas,
2026-12-07): a crop that made more than half of its growth at a speed under 0.875 is capped at ★★, so waiting for the
month to turn before harvesting does not lift it. Care (wet share of the growing time) counts wet time, not
growth, so a slow crop kept wet is not punished twice. The greenhouse sets the speed to 1.

Average speed per season (1 = full speed):

| Crop | Range °C | Rain hurts | rio águas | rio seca | mata águas | mata seca | serra águas | serra seca | campo águas | campo seca |
|---|---|---|---|---|---|---|---|---|---|---|
| Rabanete | 12–26 | no | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| Alface | 12–21 | yes | 0.76 | 0.97 | 0.79 | 0.98 | 0.88 | 1 | 0.75 | 0.90 |
| Feijão | 17–27 | no | 1 | 1 | 1 | 1 | 1 | 0.95 | 1 | 1 |
| Couve | 12–25 | no | 1 | 1 | 1 | 1 | 1 | 1 | 0.99 | 1 |
| Melancia | 21–32 | no | 1 | 0.95 | 1 | 0.86 | 0.96 | 0.78 | 1 | 1 |
| Cenoura | 13–21 | yes | 0.76 | 0.97 | 0.79 | 0.98 | 0.88 | 1 | 0.75 | 0.90 |
| Amendoim | 21–32 | no | 1 | 0.95 | 1 | 0.86 | 0.96 | 0.78 | 1 | 1 |
| Girassol | 18–27 | no | 1 | 1 | 1 | 0.99 | 1 | 0.91 | 1 | 1 |
| Milho | 20–30 | no | 1 | 0.98 | 1 | 0.92 | 0.99 | 0.81 | 1 | 1 |
| Abóbora | 20–30 | no | 1 | 0.98 | 1 | 0.92 | 0.99 | 0.81 | 1 | 1 |
| Batata | 13–20 | yes | 0.75 | 0.94 | 0.76 | 0.97 | 0.85 | 1 | 0.75 | 0.84 |
| Tomate | 17–24 | yes | 0.88 | 1 | 0.88 | 0.98 | 0.88 | 0.95 | 0.83 | 0.99 |
| Morango | 13–20 | yes | 0.75 | 0.94 | 0.76 | 0.97 | 0.85 | 1 | 0.75 | 0.84 |
| Batata-doce | 21–32 | no | 1 | 0.95 | 1 | 0.86 | 0.96 | 0.78 | 1 | 1 |
| Milho-pipoca | 18–30 | no | 1 | 1 | 1 | 0.99 | 1 | 0.91 | 1 | 1 |
| Cebola | 13–24 | yes | 0.88 | 1 | 0.88 | 0.98 | 0.88 | 1 | 0.83 | 0.99 |
| Algodão | 20–30 | yes | 0.88 | 0.98 | 0.88 | 0.90 | 0.87 | 0.81 | 0.90 | 1 |

Each biome gets a character from the same rule: **rio** is gentle (no crop below 0.85 in the dry season);
**campo** is hot, so cool crops suffer in summer, and its dry winter is the vegetable season; **serra** has a mild
summer (cool crops only lose to the rain) and a cold winter that slows the heat crops (the greenhouse's place);
**mata** sits in between, with a longer wet season.

## 4. Something new every month (proposal)

| Month | New |
|---|---|
| Oct | Plantio das águas: almanac letter, heat-crop seeds at the fair; manga flowers |
| Nov | Piracema starts (some fish rest, Nov–Feb); manga ripens (Nov–Jan) |
| Dec | Uva summer harvest (Dec–Jan); Natal goods on the board |
| Jan | Peak rains: fungus pressure on tomato and potato, Procura-se asks for them |
| Feb | Laranja first harvest (Feb–Jun); Carnaval |
| Mar | Safrinha: last águas sowing; piracema ends |
| Apr | Seca begins: almanac letter, cool-crop seeds at the fair |
| May | Café harvest starts (May–Sep) |
| Jun | Festa Junina (corn, peanuts, quentão in demand) |
| Jul | Serra frosts; uva winter harvest (Jul–Aug); Procura-se asks for heat crops |
| Aug | Jabuticaba flowers, fruits Sep–Nov; dry air, plots dry fastest |
| Sep | Laranja second harvest (Sep–Dec); first rains |

Fruit-tree months follow the sources in `crops-balance.md` and `crops-catalogue.md`; where a tree has a range
(jabuticaba, uva), these months are the game's choice.

## 5. Does it break the pace? Simulation

`pnpm exec tsx tools/crops/season-sim.ts` runs the `sim.ts` model for 120 days (so the 2-looks player reaches the last crop's level) with the speed above, for every biome and
four start months (players join at any time), against a world without seasons. Crops, XP curve (×8) and rested XP are
the game's own (@ff2/shared).

| Player | Days later to the last crop (algodão) | Money after 120 days | Plantings below full speed |
|---|---|---|---|
| Casual (4 looks a day) | 0 to +1 | 0 to −3 % | 5–38 % |
| Mínimo (2 looks a day) | 0 | 0 % | 11–60 % |

The limits below are kept at the values of #145 (start hard, loosen later: owner 2026-12-16); the beta list of #326 (shorter crops, no 12 h or 18 h crop) sits well inside them.

- Seasons change **what** players plant (up to 3 in 4 plantings in some biome-months are not at full speed), but
  barely change **how fast** they progress.
- For comparison (first pass of this brainstorm): a hard lock (no off-season planting) cost the 2-looks player
  7–12 days and 40–55 % of their money, because the slow crop that covers their night disappears half the year. A
  "dies when the season turns" rule with 7-day seasons cost a casual player about 100 crops in 60 days.
- **Finding:** in the first pass, mandioca needed 19 °C, so in a serra winter no long crop grew at full speed, and
  the 2-looks player who joined in April or July lost 30 % of their money. Mandioca then grew from 15 °C; with the beta list (#326)
  the longest crops are 4 to 5.5 h, so **popcorn corn grows from 18 °C** (common corn stays at 20) to keep the serra in October covered.
  **Rule for every new crop:** every biome, every month, at least one crop of 4 h or more (Nível 21 on) grows at full speed
  (it was 8 h until #326: with cassava, sugarcane and coffee out, no beta crop is that long).

`pnpm exec tsx tools/crops/season-sim.ts --check` asserts that rule, at most +13 days (casual) and +6 days (mínimo) to the
last crop (it was +4 and +6; a last crop never reached in the run fails), and at most 23 % less money (it was 15 %; the slower XP curve from Nível 20, #144, and the late crops, #145, moved it), for every biome and start month. Run it after any crop or climate change.

## 5b. Growth by the real weather (#303)

The server settles every farm hour by hour (`settleSoilWater`, with the soil): each row carries the cell's weather as its game hour begins (`SoilHour.grow`: the temperature of that hour and whether it is raining, as the clock on the HUD shows them over the farm, `skyOfHour`; Lucas 2027-01-02, until then the mean and the rain of 7 days, which no player could know). The speed is the same formula as the table with those numbers in place of the month's. A frost (3 °C or less) is too cold for every crop, so all of them outside the estufa are at 0.75; the hardy list of 2026-12-18 went away, as 3 °C is more than 4 °C below every crop's range. That weather sets the pace from then until the next row (`PlayerDoc.growthHour`, read with `farmGrowth`), on the client and the server alike, so what has grown is never taken back when the hour turns: only the pace changes (Lucas 2026-12-28). Where the history has no rows the biome table above still applies. The table is the fallback, and the sims in `tools/crops` still read it. The estufa (#276) keeps full speed by not using this speed.

**Balance check** (`weatherGrowthYear.test.ts`, weather year of #301): summer matches the table (within 0.055), but the approved sky's winter is about 6 °C colder, so May to August crops grow up to 0.15 slower on average than the table (0.3 as accepted by the owner on 2026-12-18, half since 2027-01-02). The test fails if any month is slower than that or more than 0.055 faster.

**Not simulated yet:** stars (the ★★ cap), pests, the greenhouse and the off-season bonus; the real weather instead
of monthly means.

## 6. Open

- The numbers above (ranges, monthly table, 0.0625/°C, floor 0.75, ★★ cap) are proposals until playtests.
- New crops from `crops-catalogue.md` declare a range and a rain flag; cool long crops (mandioquinha, alho)
  would give the serra winter more than the long crops of the beta.
- The weather year does not reproduce the monthly table in winter (about 6 °C colder, #303, accepted); summer is within 1 °C.
