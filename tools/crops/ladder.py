"""Crop balance ladder (docs/design/crops-balance.md, section 3). Pure data + formulas, no I/O."""
import math

# name, grow minutes, units per harvest, water need (L/M/H), unlock level
CROPS = [
    ("Rabanete", 2, 3, "M", 1), ("Alface", 5, 1, "H", 1), ("Feijão", 8, 4, "M", 2),
    ("Couve", 12, 3, "H", 3), ("Melancia", 20, 1, "H", 5), ("Cenoura", 30, 4, "M", 7),
    ("Amendoim", 45, 5, "L", 9), ("Girassol", 60, 1, "L", 11), ("Milho", 90, 2, "M", 13),
    ("Abóbora", 120, 1, "M", 15), ("Batata", 180, 4, "M", 18), ("Tomate", 240, 5, "H", 21),
    ("Morango", 360, 6, "H", 24), ("Batata-doce", 480, 4, "L", 27), ("Mandioca", 600, 5, "L", 30),
    ("Cana", 720, 4, "M", 33), ("Café", 1080, 8, "M", 36),
]
PROFIT_PER_HOUR_START = 100  # réis per plot-hour at step 0
PROFIT_GROWTH = 1.12         # per ladder step
SEED_SHARE = 0.6             # seed cost as a share of the harvest's profit
XP_SCALE, XP_POWER = 2, 0.8  # xp = XP_SCALE * minutes ** XP_POWER
WATER_FACTOR = {"L": 1.3, "M": 1.0, "H": 0.7}  # how long a watering lasts, relative
WET_HOURS = (36, 6)          # one full watering lasts this long, best and worst case
OVERRIDES = {}               # name -> (seed, price) hand fixes, if rounding breaks the rising profit/h


def nice(x):
    for limit, step in ((10, 1), (100, 5), (1000, 10), (10000, 50)):
        if x < limit:
            return max(1, int(round(x / step) * step))
    return int(round(x / 500) * 500)


def build():
    """Returns one dict per crop with its economy."""
    rows = []
    for i, (name, minutes, units, water, level) in enumerate(CROPS):
        hours = minutes / 60
        target = PROFIT_PER_HOUR_START * PROFIT_GROWTH ** i * hours
        seed = nice(SEED_SHARE * target)
        price = nice((target + seed) / units)
        seed, price = OVERRIDES.get(name, (seed, price))
        rows.append(dict(name=name, minutes=minutes, units=units, water=water, level=level, seed=seed,
                         price=price, profit=price * units - seed,
                         xp=max(1, round(XP_SCALE * minutes ** XP_POWER))))
    return rows


def waterings(row):
    hours = row["minutes"] / 60
    lo, hi = (max(1, math.ceil(hours / (w * WATER_FACTOR[row["water"]]))) for w in WET_HOURS)
    return str(lo) if lo == hi else f"{lo}–{hi}"
