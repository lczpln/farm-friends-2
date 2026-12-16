# Levels: one farm level and two crafts

Status: **structure decided** (Lucas, 2026-12-06: one Nível + light ofícios; later the same day: only **pesca** and
**cozinha**); numbers are proposals until playtests.

Cutting trees and breaking rocks are plain work that feeds the Nível (side-work share, section 2); the axe and
pickaxe tiers still open trees and rocks. There is no farming craft either: crop quality uses the Nível. The game
(`CRAFT_IDS` in `@ff2/shared`) and the sims follow this: pesca is the only gathering craft, wood and stone give
only Nível XP.
Builds on `crops-balance.md` (farm XP curve ×8, rested XP) and `economy-balance.md` (cooking, dish buffs, tool tiers).
Code: `tools/crops/economy-sim.ts` (constants under "Level and crafts"), `items-catalogue.ts` (cooking).

## 1. The rule

**The Nível says what you can do. A craft (ofício) says how well you do it.**

| | Nível (farm level) | Ofícios: pesca, cozinha |
|---|---|---|
| Range | 1 and up, no cap (last crop today at 36) | 1 to 10 each |
| On screen | the only number on the HUD | the "caderneta" page, a small badge each |
| Grows from | all work: harvests in full, other work in part (section 2) | doing that activity |
| Opens | seeds, repairs and the uncle's letters, tool tiers, beds, animals, max energy | only things inside its own activity: recipes (cozinha), fishing spots and fish (pesca) |
| Gives | access | a small bonus per level and a title at 5 and 10 (section 3) |

Why this shape, for a family game with 40+ players:
- **One gate per thing.** Every item names one requirement, either "Nível N" or "Cozinha N", never both. A child
  or a grandparent only has to follow one number to see the farm grow.
- **Any way of playing moves the farm.** Someone who mostly fishes still levels up, only slower than someone who
  farms, because crops stay the core.
- **Mastery is visible.** "Vô Zé, Mestre Pescador" is a social identity; the family can split roles (one cooks
  for the table, one fishes, one clears the woods), which feeds mutirão and the market.
- **It changes little:** prices stay "N DAY at the Nível" (`economy-balance.md`), cooking keeps its 1–10 levels and
  17 recipes, tool tiers stay gated by Nível (8 / 18 / 30).

Considered and dropped: one farm level only (no mastery, recipes by farm level); crafts only with no farm level (the
DAY pricing and the uncle's letters would need a full redo); the old split where the farm level grew only from
harvests (a fisher stands still, and several numbers gate different things).

## 2. Farm XP from all work

- **Harvest:** the crop's XP, as now; rested XP doubles it while the pool lasts.
- **Other work** (cut a tree, break a rock, cast a line): **10 % of the XP per energy of the newest seed you have
  unlocked, per energy of the action.** The newest seed's XP per energy is its XP ÷ (plant + one watering), so the
  reward follows your level by itself. Base energy counts, so a better tool never lowers XP. No rested bonus here:
  rest favours the casual player through harvests.
- **Cooking** spends no energy, so it gives no farm XP directly; dishes help the Nível through their buffs
  (Bolo de fubá, Mesa farta).

Why 10 %: a non-stop player spends 2–5× more energy outside farming than on crops (crops wait on time, trees and
fish do not), so a bigger share would let grinding outrun the 2× fairness rule. With 10 %, work outside farming is
about **19 % of a non-stop player's farm XP and 12 % of a casual's** by day 14.

| Share | Day 30 level (non-stop / casual) | Last crop, day (non-stop / casual) | Fisher with 4 plots, day 30 (non-stop / casual) |
|---|---|---|---|
| 0 % (before) | 40 / 37 | 24 / 28 | 27 / 21 |
| **10 % (proposed)** | **45 / 38** | **20 / 26** | **32 / 23** |
| 20 % | 49 / 40 | 17 / 24 | 38 / 25 |

(Mata, curve ×8, rested XP on. "Fisher" is a rio farm that never buys plots past the first 4 and fishes with all
spare energy: an extreme profile, to see how far a non-farmer gets.) The casual's pace barely moves; the non-stop
player reaches the last crop four days sooner. If that is too fast, raise the curve to ×9 (day 3 ratio then 2.2×,
over the 2× target) or lower the share; 10 % keeps both checks.

Re-run on the game's own rules (PR 24, `pnpm exec tsx tools/crops/economy-sim.ts 45 mata`): with 10 %, day 30 is
level 46 / 38, the last crop opens on day 18 / 26 and work outside farming is 21 % / 14 % of farm XP on day 14. The
0 % and 20 % rows and the fisher column above are from the first run and were not re-measured.

## 3. The two crafts

Both share cooking's curve: level L needs **20 × (L − 1)²** craft XP in total (1,620 for level 10).

| Craft | Grows from | Craft XP | Bonus per level | Opens |
|---|---|---|---|---|
| Cozinha | cooking a dish | 4 + 3 × the dish's level | — (recipes are the reward) | recipes 1–10 (`economy-balance.md`) |
| Pesca | casting | 0.35 per energy | bite window +3 % | fishing spots and fish by level (spots to design with the fishing map) |

Titles at 5 and 10 (pt-BR, from the old game's fishing titles where they exist): Aprendiz de pescador / Mestre
pescador, Ajudante de cozinha / Quituteira·Quituteiro. Dish buffs (`economy-balance.md`) add to the craft bonus;
one buff per kind at a time, as now.

The farm's biome shapes when pesca is mastered: a rio farm fishes from day 1, the others after the bridge.

| Craft level 10 reached on day (non-stop / casual) | Mata | Serra | Rio | Campo |
|---|---|---|---|---|
| Pesca (after the bridge; rio from day 1) | 13 / 36 | 14 / 36 | 13 / 30 | 14 / 36 |

A farm far from water can also fish elsewhere: friends' farms, mutirão, the village's wild areas (not simulated
yet). That gives family and friends a reason to visit (decided: yes, section 5).

## 4. Checks

`pnpm exec tsx tools/crops/economy-sim.ts --check` now also asserts, for rio's craft (pesca): the non-stop player
masters it no sooner than day 10, the casual between days 14 and 45. The older checks still pass (level ratio ≤ 2×
from day 3, casual's last crop on days 20–45), and so does `spending-sim.ts --check`.

The tables in `crops-balance.md` section 6 and `economy-balance.md` section 3 were measured before farm XP from
other work; levels there run up to 2 lower from day 7 on.

## 5. Decisions and open questions

Decided (Lucas, 2026-12-06):
1. **Crafts away from home: yes.** Players can cut, mine and fish on friends' farms (with the owner's ok) and in
   the village's wild areas, and earn craft XP there. That is how a farm away from the river masters pesca.
2. **Bonus size: kept** at +3 % per craft level (+30 % at 10), added to dish buffs (up to +40 %).
3. **No level cap.** The Nível goes on forever; game updates keep adding content above the top player's level (the
   crop list is meant to pass 100 crops), so high-level players always have something new. Consequences:
   - the XP curve stays open-ended (L³ + 4L, ×8): the simulations play the game's own curve (@ff2/shared), with no
     cap either;
   - new crops go on the same ladder rules (profit per hour rises, XP per hour falls, unlock levels ascend), so
     `ladder.ts` and its checks extend to them; prices stay "N DAY at the Nível", which needs DAY measured past 36;
   - between updates, levels past the newest content still give max energy every 5 levels, titles and cosmetic
     rewards in the uncle's letters, so the number never feels empty;
   - crafts keep their 1–10 range for now; raising their cap is an update like any other.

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
