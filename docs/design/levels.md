# Levels: one farm level

Status: **decided** (Lucas, 2026-12-17, #404): only the Nível. The crafts (ofícios pesca and cozinha, decided
2026-12-06) are gone: "Se a pessoa gosta mais de cozinhar, ela pode passar de nível cozinhando. Se gosta de pescar,
pescando." The garden stays the heart ("tudo vai girar em torno da horta"); every other activity gives Nível XP too,
only less. Numbers are proposals until playtests.

Builds on `crops-balance.md` (farm XP curve ×8, rested XP), `economy-balance.md` (tool tiers) and `cozinha.md` (cooking).
Code: `packages/shared/src/progress/sideWork.ts` (`SIDE_XP_SHARE`, `sideWorkXp`), `fishing/fishing.ts` (`catchXp`),
`progress/cookingXp.ts`, `tools/crops/economy-sim.ts`, `oven-sim.ts` (cooking), `tools/fish/fish-catalogue.ts`.

## 1. The rule

**One number for everything.** The Nível is the only level on the HUD and the only gate: seeds, repairs and the
uncle's letters, tool tiers, beds, animals, max energy, fishing spots and recipes. Whatever the player likes doing,
the Nível medal fills; a level gained by fishing or cutting gets the same celebration as one gained in the garden.

- **One gate per thing.** A place or a recipe says "Nível N" like a seed does. A child or a grandparent follows one
  number.
- **Any way of playing moves the farm**, but planting the newest seed stays the fastest XP per energy, about three
  times any other work.

Dropped (#404): the crafts' 1–10 levels and curve, their titles, the pesca bonuses (+3 % bite window and +3 % size
per level), `Fish.publicPesca`. A saved doc's pesca XP becomes Nível XP once (PlayerDoc v19, no notice: nobody plays
yet, owner 2026-12-17).

## 2. Farm XP from all work

- **Harvest:** the crop's XP, as now; rested XP doubles it while the pool lasts.
- **Other work** (cut, break, mine, cast): **35 % of the XP per energy of the newest seed you have unlocked, per
  energy of the action** (`SIDE_XP_SHARE`, was 10 % with the crafts). The newest seed's XP per energy is its XP ÷
  (plant + one watering), so the reward follows your level by itself. Base energy counts, so a better tool never
  lowers XP. No rested bonus here.
- **Fishing:** each cast is side work (2 energy). A landed fish adds its difficulty's share of that cast's XP on top
  (`CATCH_BONUS_BY_STARS` 0, 0.1, 0.3, 0.5, 0.8 for 1 to 5 stars); the first of a species adds the side XP of 10
  energy once.
- **Village orders:** each delivery gives 2 % of the XP the player's Nível asks (`ORDERS.xpLevelShare`, Lucas
  2026-12-26), the same for every order. In the economy sim a casual player who fills every board from day 1 (2.5 a
  day) is at 24.2 instead of 23.1 on day 14, 36.0 instead of 35.1 on day 30 and 47.7 instead of 45.6 on day 60.
- **Cooking** (Lucas 2026-12-27, the oven and the kitchen's stove): taking a dish out gives its `work` × the XP per energy
  of the newest seed you have unlocked (`cookingXp`), from 0.2 for roasted peanuts to 6 for a bolo de fubá. No 35 % share
  here, as `work` is already set per dish, and no rested bonus. Cooking costs one lenha and no energy. With both fires
  a casual day gains 4 to 9 % XP ([cozinha.md](cozinha.md)).

The garden leads: side work gives 35 % of the garden's XP per energy (2.9×); fishing with the difficulty bonus gives
36–42 % (the boat's hard fish with the gold rod: 2.38×). `economy-sim.ts --check` asserts the 2.5× for side work,
`fish-catalogue.ts --check` asserts 2.35× for every spot, rod and hour.

Measured (`pnpm exec tsx tools/crops/economy-sim.ts 45 mata`, rested XP on, 2026-12-17):

| Side share | Day 3 level (non-stop / casual) | Day 30 | Last crop, day | Side work's share of farm XP, day 14 |
|---|---|---|---|---|
| 10 % (before) | 14 / 7 | 37 / 34 | — | 21 % / 14 % |
| **35 %** | **15 / 7 (2.14×)** | **40 / 35** | **21 / 32** | **38 % / 34 %** |

Day 3 is the only day past the 2× fairness target (one level, rounding); `MAX_LEVEL_RATIO` is 2.15 since #404.

## 3. Fishing spots open by Nível

| Spot | Nível | Who |
|---|---|---|
| Rio do quintal | 1 | rio farms |
| Corredeira | 5 | serra farms |
| Lagoa | 12 | mata farms (with the vara de bronze) |
| Rio da estrada | 18 | everyone, with the bridge (#275); every fish of its table at once |
| Barco | 30 | after the beta (#329) |

A campo farm has no water of its own and fishes from Nível 18. A locked spot greys the Pescar bubble with "Nível N"
under it; a tap on it shakes it and says "Abre no Nível N.". Village fish orders follow the same Nível.

## 4. Stars, one rule

Fish use the garden's star rule with no bonus of their own (`quality/harvestQuality.ts`): 20 % base, +2 % per Nível
above the thing's reference up to +20 %, plus `luckBonus`, times care (garden: share of growth wet; fish: share of good
taps, #399). No rod, tool or bait bonus to stars. A dish rolls nothing: it has the stars of its worst ingredient.

## 5. Decisions

1. **No level cap.** The Nível goes on forever; game updates keep adding content above the top player's level.
   The XP curve stays open-ended; new crops go on the same ladder rules; levels past the newest content still give
   max energy every 5 levels and cosmetic rewards in the uncle's letters.
2. **Work away from home:** players can cut, mine and fish on friends' farms and in the village's wild areas, and
   earn Nível XP there (2026-12-06; on a friend's farm only fishing, #405).

## 6. The XP curve from Nível 20 (#144)

Decided 2026-12-12; the numbers settled by Lucas 2026-12-16 (option B). Levels 1 to 19 stay on the old curve
(L³ + 4L, ×8; level 19 asks 9,160). From 20 up the XP to pass a level follows these points, with levels between them
interpolated geometrically and rounded to 100, and **+3k per level past 60**. Target: days per level rise from 1.2
to 4, and **no level asks more than 20 % over the one before** (tested from 19 to 80).

| Nível | 20 | 22 | 24 | 26 | 28 | 30 | 33 | 36 | 40 | 45 | 50 | 60 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| XP to pass | 9.9k | 11k | 13k | 18.7k | 26.8k | 38.5k | 66.4k | 74k | 80k | 92k | 100k | 130k |

The first proposal had 19k, 28k, 40k and 68k at 26, 28, 30 and 33. From 24 (13k) to 30 (40k) that cannot keep the
20 % rule, so those four points were lowered by 1.6 %, 4.3 %, 3.8 % and 2.4 %; 20 to 24 are untouched. Code:
`LEVEL_SPAN_POINTS` in `packages/shared/src/progress/level.ts`; the sims in `tools/crops/` read it from there.
