# Wilso's acupuncture (#880)

Once a Brasília day, at any hour, Wilso sells a session at his clinic in Vila do Sino: **20 energy** for **25 % of
what that energy earns in the field** with the newest seed of the player's Nível. From Nível 15 on the same price buys
**50 energy** ([why](#50-from-nível-15-on-lucas-2027-01-01)). Rules in
`packages/shared/src/brejo/acupuncture.ts`.

## Why 20 energy, and why the price follows the Nível

Energy is worth more réis at every Nível, because the newest seed earns more per energy. So the price has to follow it:

| Price | What goes wrong |
| --- | --- |
| One price for everyone (500 réis) | 71 % of a casual day at Nível 4, nearly free at Nível 36: late game gets 12,000 réis of energy for 500 |
| A share of the day's income | The day grows by better beds, bigger bars and more plots too: the price climbs from 18 % to 79 % of what the energy earns, and late game stops buying |
| **A share of what the energy earns** | The same good deal at every Nível, never a way to print money |

`newestSeedReisPerEnergy(level)` is the measure, the one side work already uses, so a new crop on the ladder moves the
price by itself. Prices are rounded to 5, 10 or 100 réis.

## The numbers

"Earns" is 20 energy put into the newest seed, "left" is what stays after paying Wilso. The shares are of the casual
day's income (`dayIncomeAt`).

| Nível | Price | Earns | Left | Price, share of the day | Left, share of the day |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 5 | 27 | 22 | 2.5 % | 10.8 % |
| 2 | 30 | 120 | 90 | 15.0 % | 45.0 % |
| 4 | 50 | 200 | 150 | 7.1 % | 21.4 % |
| 7 | 140 | 567 | 427 | 8.8 % | 26.7 % |
| 10 | 270 | 1,067 | 797 | 6.0 % | 17.7 % |
| 13 | 630 | 2,533 | 1,903 | 5.3 % | 15.9 % |
| 16 | 920 | 3,667 | 2,747 | 4.6 % | 13.7 % |
| 20 | 1,500 | 6,133 | 4,633 | 3.5 % | 10.8 % |
| 25 | 2,700 | 10,933 | 8,233 | 2.7 % | 8.2 % |
| 30 | 3,000 | 11,800 | 8,800 | 2.5 % | 7.3 % |
| 36 and up | 3,200 | 12,733 | 9,533 | 1.6 % | 4.8 % |

"Earns" holds only while a plot waits for energy. The next section says when that is.

## Why 25 % (Lucas 2026-12-29)

The first price was 60 %, set before the kitchen's 72 dishes. Per energy it cost more than twice what a common dish sells
for (185 réis against 80 at Nível 20, 380 against 119 at 36). At 25 % the two cost about the same, 75 and 160.

A day was then simulated at fixed Níveis (two visits, four visits, two and a half hours, all day; three or four meals or
none; the best crop for each plot, every upgrade the Nível allows bought, rain left out):

- **With one garden, from about Nível 16 on, energy is left over** once everything is planted, with or without food. The 20
  extra go to fishing or the mine and bring about 540 réis at Nível 20 and 2,360 at 36, so a session is no profit there.
- **When energy runs short it earns more than the table says,** up to twice as much, as a second crop on wet soil costs no
  watering: early on for who plays long, and late with the estufa and the second garden (about 27,000 at Nível 42).
- **Food often covers the shortage at Nível 36 with the estufa,** and not with the second garden.
- **It stays small:** the best gain found goes from about 6 % of a day at the old price to about 7 %.

## 50 from Nível 15 on (Lucas 2027-01-01)

The [satiety](cozinha.md#satiety) gives up to 176 energy a day in moquecas to who comes four times, so 20 at this price was worth no walk: at
Nível 21 they brought 700 to 800 réis and cost 2,300. 50 for the same 2,300 bring about 1,800 to 2,050 and 3 to 4 % more XP, and
at Nível 36 they earn more than they cost. It starts where the kitchen opens: before that nearly every plot waits for energy, and 50 for next to
nothing would be the strongest thing in the game. With a plot waiting for every point the 50 could bring up to a quarter of
a casual day (Nível 25); with one garden planted none waits, and the gain is that of the simulation. The tables here are of the first 20.

## Trade-offs

- **Fishing or mining with it seldom pays.** It is for who still has plots to plant, and the wiki says so.
- **Food and a session add up.** A meal fills the belly, a session has its day. Cooking gives XP too, but takes
  planning: the session is for who has nothing cooked.
- **Stars, better tools and crops with a role** raise what the energy really earns, so a careful late player keeps more
  than the table says. The daily limit holds it.
- **No reputation discount.** Reputation changes the prices of shop goods; this is a service, as the forge is.

## Rules that keep it honest

- The room settles everything at once: price, energy and the day's turn (`takeAcupuncture`). The scene only shows it, so
  closing the game halfway loses nothing, and asking again after a lost answer is never charged twice.
- It is refused when the energy does not fit whole in the bar (nobody pays for lost energy), when réis are short, and when the
  day's session is taken. The next one opens at 00:00 Brasília.
- The farmer has to stand by the stretcher, and a rescue from the Brejo not paid yet comes first.
