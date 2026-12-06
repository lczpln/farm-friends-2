#!/usr/bin/env python3
"""Energy balance: simulates a player who farms all day without stopping, and a casual one, minute by minute.

Each awake minute the player harvests what is ready (free), waters dry plots and replants empty ones, paying the
action costs in energy. Energy regenerates in real time: 0.5 per minute awake, 1 per minute x bed while asleep
(Lucas, 2026-12-06; naps count); at night the
all-day player sleeps in bed. A plot is worth replanting with the crop that pays most per "real cost" of a cycle:
the longer of its growth time and the time it takes to regenerate the energy it costs.

Usage: python3 energy_sim.py            compares the cost sets in COST_SETS
       python3 energy_sim.py --table    prints réis and XP per energy for each crop (proposed costs)
       python3 energy_sim.py --check    asserts the energy rules with the proposed costs
"""
import math
import random

from ladder import WATER_FACTOR, build
from progress import level_from_xp, plots_for

CROPS = build()
DAYS = 7
START_MONEY = 50
ENERGY_START_MAX = 100
ENERGY_MAX_PER_5_LEVELS = 10  # max energy grows with level (design 6g); proposed +10 every 5 levels
BED_MULTIPLIER = 1.0          # first bed (mat 1.1x later); 1.0 keeps the test conservative
SLEEP_REGEN_PER_MIN = 1.0     # asleep (logged out in bed), before the bed multiplier
ACTIONS_PER_MINUTE = 20       # a person can tap/drag about this many plot actions in a minute

# Cost sets to compare. regen = energy per minute while awake; till is paid once, when a new plot is opened.
COST_SETS = {
    "antigo (plantar 6, regar 2)": dict(plant=6, water=2, till=4, regen=0.5),
    "metade (plantar 3, regar 1)": dict(plant=3, water=1, till=3, regen=0.5),
    "proposta (plantar 2, regar 1)": dict(plant=2, water=1, till=2, regen=0.5),
    "mínima (plantar 1, regar 1)": dict(plant=1, water=1, till=1, regen=0.5),
}
PROPOSED = "proposta (plantar 2, regar 1)"
TYPICAL_WET_HOURS = 18

ALL_DAY = [(7 * 60, 23 * 60)]  # awake and playing, minutes of the day
CASUAL = [(t, t + 10) for t in (7 * 60 + 30, 12 * 60 + 30, 19 * 60, 22 * 60 + 30)]  # 4 visits of 10 min


def max_energy(level):
    return ENERGY_START_MAX + ENERGY_MAX_PER_5_LEVELS * (level // 5)


def waterings_needed(crop, wet_hours):
    return max(1, math.ceil(crop["minutes"] / 60 / (wet_hours * WATER_FACTOR[crop["water"]])))


def run(costs, sessions, days=DAYS, seed=1):
    rng = random.Random(seed)
    wet_by_day = [rng.uniform(6, 36) for _ in range(days + 1)]
    regen_per_hour = costs["regen"] * 60
    energy, money, xp, level = ENERGY_START_MAX, START_MONEY, 0, 1
    plots = []  # dict(crop, grown, wet_until)
    awake_minutes = blocked_minutes = 0
    first_empty = None
    daily = []
    day_stats = dict(money=0, xp=0, actions=0, energy_spent=0)
    for minute in range(days * 1440):
        day, tod = divmod(minute, 1440)
        awake = any(a <= tod < b for a, b in sessions)
        # regen: awake rate while playing, bed rate while away (both players log out in bed)
        rate = costs["regen"] if awake else SLEEP_REGEN_PER_MIN * BED_MULTIPLIER
        energy = min(max_energy(level), energy + rate)
        # growth: one minute while wet
        for p in plots:
            if p["crop"] and p["wet_until"] > minute:
                p["grown"] += 1
        if awake:
            awake_minutes += 1
            budget = ACTIONS_PER_MINUTE
            wanted_but_broke = False
            # harvest (free)
            for p in plots:
                c = p["crop"]
                if c and p["grown"] >= c["minutes"] and budget:
                    money += c["price"] * c["units"]
                    day_stats["money"] += c["price"] * c["units"]
                    xp += c["xp"]
                    day_stats["xp"] += c["xp"]
                    p["crop"] = None
                    budget -= 1
                    day_stats["actions"] += 1
            level = level_from_xp(xp)
            # open new plots (till once)
            while len(plots) < plots_for(level):
                if energy < costs["till"]:
                    wanted_but_broke = True
                    break
                energy -= costs["till"]
                day_stats["energy_spent"] += costs["till"]
                plots.append(dict(crop=None, grown=0, wet_until=0))
            # water dry plots
            for p in plots:
                if p["crop"] and p["wet_until"] <= minute and budget:
                    if energy < costs["water"]:
                        wanted_but_broke = True
                        break
                    energy -= costs["water"]
                    day_stats["energy_spent"] += costs["water"]
                    p["wet_until"] = minute + wet_by_day[day] * 60 * WATER_FACTOR[p["crop"]["water"]]
                    budget -= 1
                    day_stats["actions"] += 1
            # replant empty plots, then water them
            next_visit = next_return(sessions, minute, tod)
            for p in plots:
                if p["crop"] or budget < 2:
                    continue
                best, best_score = None, 0
                for c in CROPS:
                    if c["level"] > level or c["seed"] > money:
                        continue
                    cycle_energy = costs["plant"] + costs["water"] * waterings_needed(c, wet_by_day[day])
                    grow_hours = max(c["minutes"], next_visit(c["minutes"])) / 60
                    real_hours = max(grow_hours, cycle_energy / regen_per_hour)
                    score = c["profit"] / real_hours
                    if score > best_score:
                        best, best_score = c, score
                if not best:
                    continue
                if energy < costs["plant"] + costs["water"]:
                    wanted_but_broke = True
                    break
                energy -= costs["plant"] + costs["water"]
                day_stats["energy_spent"] += costs["plant"] + costs["water"]
                money -= best["seed"]
                day_stats["money"] -= best["seed"]
                p.update(crop=best, grown=0, wet_until=minute + wet_by_day[day] * 60 * WATER_FACTOR[best["water"]])
                budget -= 2
                day_stats["actions"] += 2
            if wanted_but_broke:
                blocked_minutes += 1
                if first_empty is None:
                    first_empty = minute - sessions[0][0]
        if tod == 1439:
            daily.append(dict(day_stats, level=level, blocked=blocked_minutes / max(1, awake_minutes)))
            day_stats = dict(money=0, xp=0, actions=0, energy_spent=0)
            awake_minutes = blocked_minutes = 0
    return dict(first_empty=first_empty, daily=daily)


def next_return(sessions, minute, tod):
    """Returns f(grow_minutes) -> minutes until the first awake minute at or after the crop is ready."""

    def wait(grow):
        ready = tod + grow
        for d in range(0, 4):
            for a, b in sorted(sessions):
                t = d * 1440 + a
                if t + (b - a) > ready:
                    return max(ready, t) - tod
        return grow
    return wait


def main():
    for name, costs in COST_SETS.items():
        print(f"\n## {name}, regen {costs['regen']}/min awake, {SLEEP_REGEN_PER_MIN * BED_MULTIPLIER}/min asleep")
        for label, sessions in (("o dia todo (7h–23h)", ALL_DAY), ("casual (4 visitas de 10 min)", CASUAL)):
            r = run(costs, sessions)
            fe = r["first_empty"]
            fe_txt = "nunca" if fe is None else f"{fe} min"
            print(f"{label}: energia acaba pela 1ª vez após {fe_txt}")
            for i in (0, 2, 6):
                d = r["daily"][i]
                print(f"  dia {i + 1}: nível {d['level']}, lucro {d['money']} réis, {d['xp']} XP, "
                      f"{d['actions']} ações, {d['energy_spent']:.0f} energia, sem energia {d['blocked'] * 100:.0f}% do tempo")


def table():
    costs = COST_SETS[PROPOSED]
    print("| Crop | Energy per cycle | Réis per energy | XP per energy |")
    print("|---|---|---|---|")
    for c in CROPS:
        e = costs["plant"] + costs["water"] * waterings_needed(c, TYPICAL_WET_HOURS)
        print(f"| {c['name']} | {e} | {c['profit'] / e:.0f} | {c['xp'] / e:.1f} |")


def check():
    costs = COST_SETS[PROPOSED]
    all_day, casual = run(costs, ALL_DAY), run(costs, CASUAL)
    assert casual["first_empty"] is None, "a casual player must never run out of energy farming"
    assert all_day["first_empty"] >= 60, "a full bar must last at least an hour of non-stop farming"
    assert all_day["first_empty"] <= 180, "energy must still pace a player who farms non-stop"
    old = run(COST_SETS["antigo (plantar 6, regar 2)"], ALL_DAY)
    assert old["first_empty"] < all_day["first_empty"], "the proposal must spend less than the old costs"
    print("check ok")


if __name__ == "__main__":
    import sys
    if "--table" in sys.argv:
        table()
    elif "--check" in sys.argv:
        check()
    else:
        main()
