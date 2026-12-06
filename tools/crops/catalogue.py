#!/usr/bin/env python3
"""Game numbers for every crop in docs/design/crops-catalogue.md, placed on the decided ladder (ladder.py).

Rules (docs/design/crops-balance.md):
- The 17 ladder crops keep their decided numbers; they are the anchors.
- A new bed crop gets its game time from its real cycle through a smooth real-days -> game-minutes curve, its
  profit per hour and unlock level from the anchors at that game time, then seed, price and XP from the same formulas
  as the ladder. So profit/h still rises with slower crops and nothing breaks the 18 h cap.
- Trees get a first-fruit time in game days from real years, then a harvest every 1–3 days in their real season.

Usage: python3 catalogue.py beds | trees      (prints a markdown table)
"""
import math
import sys

from economy_sim import CASUAL_INCOME_PER_DAY
from ladder import SEED_SHARE, XP_POWER, XP_SCALE, build, nice
from progress import plots_for

ANCHORS = build()
UNITS = {"folha": 2, "raiz": 4, "fruto": 4, "grão": 5}

# Real days (midpoint of the catalogue range) -> game minutes. Monotonic, log-log interpolated.
REAL_TO_GAME = [(25, 2), (40, 5), (55, 8), (70, 12), (80, 20), (90, 30), (100, 60), (110, 90),
                (120, 120), (135, 180), (150, 240), (170, 360), (200, 480), (270, 600), (450, 720), (730, 1080)]

# name, real days, water, food/kind, biome, season
BEDS = [
    ("Rúcula", 50, "H", "folha", "rio", "seca"), ("Mostarda", 47, "M", "folha", "any", "seca"),
    ("Manjericão", 60, "M", "folha", "any", "águas"), ("Abobrinha", 52, "M", "fruto", "campo", "ambas"),
    ("Pepino", 52, "H", "fruto", "rio", "águas"), ("Nabo", 55, "M", "raiz", "any", "seca"),
    ("Coentro", 55, "M", "folha", "any", "águas"), ("Beterraba", 65, "M", "raiz", "serra", "ambas"),
    ("Agrião", 65, "H", "folha", "rio", "seca"), ("Salsa", 65, "M", "folha", "any", "seca"),
    ("Almeirão", 65, "M", "folha", "any", "seca"), ("Maxixe", 65, "M", "fruto", "campo", "águas"),
    ("Vagem", 65, "M", "fruto", "any", "águas"), ("Ervilha", 65, "M", "fruto", "serra", "seca"),
    ("Espinafre", 70, "H", "folha", "rio", "seca"), ("Feijão-de-corda", 70, "L", "grão", "campo", "águas"),
    ("Painço", 75, "L", "grão", "campo", "safrinha"), ("Hortelã", 75, "H", "folha", "rio", "ambas"),
    ("Quiabo", 75, "M", "fruto", "campo", "águas"), ("Taioba", 85, "H", "folha", "mata", "águas"),
    ("Cebolinha", 90, "M", "folha", "any", "ambas"), ("Gergelim", 90, "L", "grão", "campo", "águas"),
    ("Brócolis", 95, "M", "folha", "serra", "ambas"), ("Chuchu", 95, "H", "fruto", "rio", "águas"),
    ("Jiló", 95, "M", "fruto", "campo", "águas"), ("Milheto", 95, "L", "grão", "campo", "águas"),
    ("Amaranto", 95, "L", "grão", "campo", "safrinha"), ("Repolho", 100, "M", "folha", "serra", "ambas"),
    ("Couve-flor", 100, "M", "folha", "serra", "ambas"), ("Ora-pro-nóbis", 105, "L", "folha", "campo", "águas"),
    ("Pimenta", 105, "M", "fruto", "campo", "águas"), ("Pimentão", 110, "M", "fruto", "campo", "águas"),
    ("Berinjela", 110, "M", "fruto", "campo", "águas"), ("Arroz", 110, "H", "grão", "rio", "águas"),
    ("Sorgo", 110, "L", "grão", "campo", "safrinha"), ("Trigo", 110, "H", "grão", "campo", "seca"),
    ("Grão-de-bico", 110, "M", "grão", "campo", "seca"), ("Lentilha", 110, "L", "grão", "serra", "seca"),
    ("Cevada", 115, "H", "grão", "serra", "seca"), ("Ervilha seca", 115, "M", "grão", "serra", "seca"),
    ("Aveia", 120, "M", "grão", "serra", "seca"), ("Mamona", 120, "L", "grão", "campo", "águas"),
    ("Soja", 125, "M", "grão", "campo", "águas"), ("Linhaça", 135, "L", "grão", "serra", "seca"),
    ("Cará-do-ar", 135, "M", "raiz", "mata", "águas"), ("Milho-pipoca", 140, "M", "grão", "campo", "águas"),
    ("Quinoa", 145, "L", "grão", "campo", "safrinha"), ("Cebola", 150, "M", "raiz", "serra", "seca"),
    ("Algodão", 155, "M", "fruto", "campo", "águas"), ("Alho", 165, "M", "raiz", "serra", "seca"),
    ("Cará", 165, "M", "raiz", "rio", "seca"), ("Inhame", 165, "H", "raiz", "rio", "águas"),
    ("Araruta", 200, "L", "raiz", "campo", "águas"), ("Gengibre", 270, "H", "raiz", "mata", "águas"),
    ("Cúrcuma", 270, "H", "raiz", "mata", "águas"), ("Mandioquinha", 330, "M", "raiz", "serra", "seca"),
]

# name, real years to first fruit, harvests (C = continuous, n = per year), season, biome
TREES = [
    ("Acerola", 0.7, 3, "Oct–Apr", "campo"), ("Mamão", 0.75, "C", "all year", "rio"),
    ("Maracujá", 0.6, "C", "Dec–Jul", "rio"), ("Banana", 1.1, "C", "all year", "rio"),
    ("Abacaxi", 1.3, 1, "Nov–Feb", "campo"), ("Figo", 1.5, 1, "Nov–Feb", "serra"),
    ("Amora", 1.5, 1, "Nov–Jan", "serra"), ("Caju", 1.5, 1, "Aug–Dec", "campo"),
    ("Carambola", 1.75, 2, "Jan–Apr, Jun–Aug", "rio"), ("Pitaya", 1.75, 3, "Dec–Apr", "campo"),
    ("Uva", 1.75, 2, "Dec–Feb, Jul–Aug", "serra"), ("Goiaba", 2, 2, "Jan–Apr", "campo"),
    ("Graviola", 2.5, 1, "Apr–Sep", "campo"), ("Limão", 2.5, "C", "all year", "campo"),
    ("Mexerica", 2.5, 1, "Apr–Aug", "serra"), ("Pitanga", 2.5, 2, "Sep–Nov, Feb–Mar", "mata"),
    ("Araçá", 2.5, 1, "Oct–Dec", "campo"), ("Araticum", 2.5, 1, "Feb–Mar", "campo"),
    ("Fruta-do-conde", 2.5, 1, "Feb–Apr", "campo"), ("Atemoia", 2.5, 1, "Mar–Jun", "campo"),
    ("Cacau", 2.5, 2, "Oct–Mar, May–Sep", "mata"), ("Pêssego", 2.5, 1, "Oct–Dec", "serra"),
    ("Ameixa", 2.5, 1, "Nov–Jan", "serra"), ("Nêspera", 2.5, 1, "Jun–Sep", "serra"),
    ("Mirtilo", 2.5, 1, "Sep–Dec", "serra"), ("Coco", 2.5, "C", "all year", "rio"),
    ("Cupuaçu", 3, 1, "Jan–Apr", "mata"), ("Jabuticaba", 3.5, 2, "Sep–Nov", "mata"),
    ("Açaí", 3.5, 1, "Jul–Dec", "rio"), ("Abacate", 3.5, 1, "Feb–Sep", "serra"),
    ("Caqui", 3.5, 1, "Mar–Jul", "serra"), ("Maçã", 3.5, 1, "Jan–Apr", "serra"),
    ("Pera", 3.5, 1, "Dec–Feb", "serra"), ("Laranja", 4, 2, "Feb–Jun, Sep–Dec", "campo"),
    ("Manga", 4, 1, "Oct–Jan", "campo"), ("Lichia", 4, 1, "Dec–Jan", "serra"),
    ("Cagaita", 4.5, 1, "Sep–Oct", "campo"), ("Baru", 4.5, 1, "Sep–Oct", "campo"),
    ("Mangaba", 4.5, 1, "Jul–Jan", "campo"), ("Macadâmia", 4.5, 1, "Feb–Jul", "serra"),
    ("Noz-pecã", 4.5, 1, "Mar–Jun", "serra"), ("Jaca", 5, 1, "Dec–Apr", "mata"),
    ("Pequi", 6.5, 1, "Oct–Feb", "campo"), ("Buriti", 7.5, 1, "Oct–Mar", "rio"),
    ("Jatobá", 10, 1, "Sep–Nov", "campo"),
]
TREE_UNITS = 6
TREE_SHARE = 0.5  # a tree earns half of what one plot earns a casual player per day at its level, XP too
#                  (no seed, no energy, harvests itself in season; but it takes a tile and years to start)
TREE_SEEDLING_HARVESTS = 3  # seedling price = value of this many harvests


def interp(points, x):
    """Log-log linear interpolation over sorted (x, y) points, clamped at the ends."""
    if x <= points[0][0]:
        return points[0][1]
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        if x <= x1:
            f = (math.log(x) - math.log(x0)) / (math.log(x1) - math.log(x0))
            return math.exp(math.log(y0) + f * (math.log(y1) - math.log(y0)))
    return points[-1][1]


def anchor_curve(key):
    """(minutes, value) points from the 17 anchors, value = profit/h or level."""
    pts = []
    for a in ANCHORS:
        v = a["profit"] / (a["minutes"] / 60) if key == "rate" else a["level"]
        pts.append((a["minutes"], max(v, 1)))
    return pts


RATE, LEVEL = anchor_curve("rate"), anchor_curve("level")
LEVEL_TO_MINUTES = sorted(((a["level"], a["minutes"]) for a in ANCHORS), key=lambda p: p[0])


def snap_minutes(m):
    steps = [2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 45, 60, 75, 90, 105, 120, 150, 180, 210, 240, 300, 360,
             420, 480, 540, 600, 660, 720, 840, 960, 1080]
    return min(steps, key=lambda s: abs(math.log(s / m)))


def bed_row(name, real_days, water, kind, biome, season):
    minutes = snap_minutes(interp(REAL_TO_GAME, real_days))
    hours = minutes / 60
    rate = interp(RATE, minutes)
    level = max(1, round(interp(LEVEL, minutes)))
    units = UNITS[kind]
    profit = rate * hours
    price = nice(profit * (1 + SEED_SHARE) / units)
    seed = nice(max(1, price * units - profit))  # price first, so rounding barely moves profit/h
    xp = max(1, round(XP_SCALE * minutes ** XP_POWER))
    return dict(name=name, real=real_days, minutes=minutes, level=level, seed=seed, price=price, units=units,
                profit=price * units - seed, xp=xp, water=water, kind=kind, biome=biome, season=season)


def tree_row(name, years, harvests, season, biome):
    first_days = min(14, max(1, round(1 + 1.5 * years)))
    level = min(45, round(6 + 4 * years))
    interval_days = 1 if harvests == "C" else (2 if harvests >= 2 else 3)
    plot_income_day = interp(sorted(CASUAL_INCOME_PER_DAY.items()), level) / plots_for(level)
    price = nice(TREE_SHARE * plot_income_day * interval_days / TREE_UNITS)
    crop_minutes = interp(LEVEL_TO_MINUTES, min(level, LEVEL_TO_MINUTES[-1][0]))
    crop_xp = XP_SCALE * crop_minutes ** XP_POWER
    casual_harvests_per_day = min(4, 24 * 60 / crop_minutes)
    xp = max(1, round(TREE_SHARE * crop_xp * casual_harvests_per_day * interval_days))
    seedling = nice(TREE_SEEDLING_HARVESTS * price * TREE_UNITS)
    return dict(name=name, years=years, first=first_days, level=level, interval=interval_days, price=price,
                units=TREE_UNITS, seedling=seedling, xp=xp, season=season, biome=biome)


def fmt(minutes):
    return f"{minutes} min" if minutes < 60 else f"{minutes / 60:g} h"


def print_beds():
    rows = sorted((bed_row(*b) for b in BEDS), key=lambda r: (r["minutes"], r["real"], r["name"]))
    print("| Crop | Real cycle (d) | Game time | Level | Seed | Sell / unit | Units | Profit | Profit / h | XP | Water | Season | Biome |")
    print("|---|---|---|---|---|---|---|---|---|---|---|---|---|")
    for r in rows:
        print(f"| {r['name']} | {r['real']} | {fmt(r['minutes'])} | {r['level']} | {r['seed']} | {r['price']} | "
              f"{r['units']} | {r['profit']} | {r['profit'] / (r['minutes'] / 60):.0f} | {r['xp']} | {r['water']} | "
              f"{r['season']} | {r['biome']} |")


def print_trees():
    rows = sorted((tree_row(*t) for t in TREES), key=lambda r: (r["first"], r["level"], r["name"]))
    print("| Tree | Real first fruit (yr) | Game first fruit | Level | Seedling | Harvest every | Fruit / unit | Units | XP / harvest | Season (real months) | Biome |")
    print("|---|---|---|---|---|---|---|---|---|---|---|")
    for r in rows:
        print(f"| {r['name']} | {r['years']:g} | {r['first']} d | {r['level']} | {r['seedling']} | {r['interval']} d | "
              f"{r['price']} | {r['units']} | {r['xp']} | {r['season']} | {r['biome']} |")


if __name__ == "__main__":
    print_trees() if "trees" in sys.argv else print_beds()
