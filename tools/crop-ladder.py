#!/usr/bin/env python3
"""First-pass crop balance ladder (docs/design/crops-balance.md, section 3).

Prints the markdown table. Change the constants and re-run when a rule changes.
"""
import math

# name, grow minutes, units per harvest, water need (L/M/H), unlock level
CROPS = [
    ("Rabanete", 2, 3, "M", 1), ("Alface", 5, 1, "H", 1), ("Feijão", 10, 4, "M", 2),
    ("Couve", 15, 3, "H", 3), ("Melancia", 25, 1, "H", 5), ("Cenoura", 40, 4, "M", 7),
    ("Amendoim", 60, 5, "L", 9), ("Girassol", 90, 1, "L", 11), ("Milho", 120, 2, "M", 13),
    ("Abóbora", 180, 1, "M", 15), ("Batata", 240, 4, "M", 18), ("Tomate", 360, 5, "H", 21),
    ("Morango", 480, 6, "H", 24), ("Batata-doce", 720, 4, "L", 27), ("Mandioca", 1440, 5, "L", 30),
    ("Cana", 2880, 4, "M", 34), ("Café", 4320, 8, "M", 38),
]
PROFIT_PER_HOUR_START = 100  # réis per plot-hour at step 0
PROFIT_GROWTH = 1.105        # per ladder step
SEED_SHARE = 0.6             # seed cost as a share of the harvest's profit
WET_HOURS = (36, 6)          # one full watering lasts this long, best and worst case
WATER_FACTOR = {"L": 1.3, "M": 1.0, "H": 0.7}
# Hand fixes where rounding on 1-unit crops broke the rising profit/h: name -> (seed, price)
OVERRIDES = {"Alface": (5, 16), "Feijão": (10, 9), "Melancia": (35, 105)}


def nice(x):
    for limit, step in ((10, 1), (100, 5), (1000, 10), (10000, 50)):
        if x < limit:
            return max(1, int(round(x / step) * step))
    return int(round(x / 500) * 500)


def fmt(minutes):
    return f"{minutes} min" if minutes < 60 else f"{minutes / 60:g} h"


def main():
    print("| Crop | Grow time | Unlock level | Seed | Sell / unit | Units | Profit / harvest | Profit / h | XP | XP / h | Waterings |")
    print("|---|---|---|---|---|---|---|---|---|---|---|")
    last = 0
    for i, (name, minutes, units, water, level) in enumerate(CROPS):
        hours = minutes / 60
        target = PROFIT_PER_HOUR_START * PROFIT_GROWTH ** i * hours
        seed = nice(SEED_SHARE * target)
        price = nice((target + seed) / units)
        seed, price = OVERRIDES.get(name, (seed, price))
        profit = price * units - seed
        per_hour = profit / hours
        assert per_hour >= last, f"profit/h must rise: {name}"
        last = per_hour
        xp = max(1, round(2 * minutes ** 0.8))
        lo, hi = (max(1, math.ceil(hours / (w * WATER_FACTOR[water]))) for w in WET_HOURS)
        waterings = str(lo) if lo == hi else f"{lo}–{hi}"
        print(f"| {name} | {fmt(minutes)} | {level} | {seed} | {price} | {units} | {profit} | {per_hour:.0f} | {xp} | {xp / hours:.0f} | {waterings} |")


if __name__ == "__main__":
    main()
