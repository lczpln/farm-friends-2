# Levels: one farm level and four crafts

Status: **structure decided** (Lucas, 2026-12-06: "Nível + 4 ofícios leves"); numbers are proposals until playtests.

**Changed (Lucas, 2026-12-06, later):** only **two** crafts remain, **pesca** and **cozinha**. Lenha and mineração
are no longer crafts: cutting and mining are plain work that feeds the Nível (side-work share, §2) and their tools'
tiers still open trees and rocks. There is no farming craft either: crop quality uses the Nível. The sim follows
this (only pesca is a gathering craft; wood and stone give only Nível XP); the lenha and mineração rows in
section 3 are kept as the record of the dropped design.
Builds on `crops-balance.md` (farm XP curve ×8, rested XP) and `economy-balance.md` (cooking, dish buffs, tool tiers).
Code: `tools/crops/economy-sim.ts` (constants under "Level and crafts"), `items-catalogue.ts` (cooking).

## 1. The rule

**The Nível says what you can do. A craft (ofício) says how well you do it.**

| | Nível (farm level) | Ofícios: pesca, cozinha, lenha, mineração |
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
  for the table, one fishes, one mines), which feeds mutirão and the market.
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

## 3. The four crafts

All four share cooking's curve: level L needs **20 × (L − 1)²** craft XP in total (1,620 for level 10).

| Craft | Grows from | Craft XP | Bonus per level | Opens |
|---|---|---|---|---|
| Cozinha | cooking a dish | 4 + 3 × the dish's level | — (recipes are the reward) | recipes 1–10 (`economy-balance.md`) |
| Pesca | casting | 0.35 per energy | bite window +3 % | fishing spots and fish by level (spots to design with the fishing map) |
| Lenha | cutting trees | 1.0 per energy | +3 % chance of 1 extra wood | nothing: the axe tier opens trees |
| Mineração | breaking rocks | 1.5 per energy | +3 % chance of 1 extra stone or ore | nothing: the pickaxe tier opens rocks |

Titles at 5 and 10 (pt-BR, from the old game's fishing titles where they exist): Aprendiz de pescador / Mestre
pescador, Ajudante de cozinha / Quituteira·Quituteiro, Lenhador·Lenhadora / Mestre lenhador·a, Cavouqueiro·a /
Mestre minerador·a. Dish buffs (`economy-balance.md`) add to the craft bonus; one buff per kind at a time, as now.

Trees and rocks are limited per farm and fish are not, so wood and stone give more XP per energy. The farm's biome
then shapes its crafts, which fits the biome design (each has an advantage):

| Craft level 10 reached on day (non-stop / casual) | Mata | Serra | Rio | Campo |
|---|---|---|---|---|
| Pesca (after the bridge; rio from day 1) | 13 / 36 | 14 / 36 | 13 / 30 | 14 / 36 |

(Lenha and mineração were dropped as crafts, see the top of this page.) A craft the farm's land lacks is mastered by working elsewhere:
friends' farms, mutirão, the village's wild areas (not simulated yet). That gives family and friends a reason to
visit (decided: yes, section 5).

## 4. Checks

`pnpm exec tsx tools/crops/economy-sim.ts --check` now also asserts, for rio's craft (pesca): the non-stop player
masters it no sooner than day 10, the casual between days 14 and 45 (the mata lenha and serra mineração checks
went with those crafts). The
older checks still pass (level ratio ≤ 2× from day 3, casual's last crop on days 20–45), and so does
`spending-sim.ts --check`.

The tables in `crops-balance.md` section 6 and `economy-balance.md` section 3 were measured before farm XP from
other work; levels there run up to 2 lower from day 7 on.

## 5. Decisions and open questions

Decided (Lucas, 2026-12-06):
1. **Crafts away from home: yes.** Players can cut, mine and fish on friends' farms (with the owner's ok) and in
   the village's wild areas, and earn craft XP there. That is how a campo farm masters lenha.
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
