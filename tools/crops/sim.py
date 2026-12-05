#!/usr/bin/env python3
"""Simulates player types farming the crop ladder, to test the balance (docs/design/crops-balance.md, section 4).

Model: real-time growth that only runs while the plot is wet; every check-in the player harvests, sells, waters
every plot and replants each empty plot with the crop that pays the most money per hour *until the check-in where
they can harvest it* (a player who knows when they will be back). Weather sets how long a watering lasts each day
(6–36 h, times the crop's water factor). Level curve from the old game: total XP for level L = L^3 + 4L.

Usage: python3 sim.py [days] [level_scale]   |   python3 sim.py --check
"""
import random
import sys
from collections import Counter

from ladder import WATER_FACTOR, build

CROPS = build()
DAYS = int(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1].isdigit() else 90
START_MONEY = 50
MAX_LEVEL = 60
LEVEL_SCALE = float(sys.argv[2]) if len(sys.argv) > 2 and sys.argv[2][0].isdigit() else 4  # multiplies the old game's XP curve (proposed 4)


def plots_for(level):
    """Plots grow as the player clears land (design 4); assumed 4 at start, +1 every 2 levels, up to 20."""
    return min(20, 4 + level // 2)


def xp_for_level(level):
    return LEVEL_SCALE * (level ** 3 + 4 * level)


def level_from_xp(xp):
    level = 1
    while level < MAX_LEVEL and xp_for_level(level + 1) <= xp:
        level += 1
    return level


def sessions(start_h, end_h, every_min):
    out, t = [], start_h * 60
    while t <= end_h * 60:
        out.append(t)
        t += every_min
    return out


# Minutes of the day (BRT) when each player type opens the game.
PROFILES = {
    "ativo (3 sessões, olha a cada 2 min)": sessions(7.5, 8, 2) + sessions(12.5, 13, 2) + sessions(19.5, 21.5, 2),
    "casual (4 olhadas/dia)": [7.5 * 60, 12.5 * 60, 19 * 60, 22.5 * 60],
    "mínimo (2 olhadas/dia)": [8 * 60, 21 * 60],
}


def run(profile, days, seed=1):
    rng = random.Random(seed)
    checks = [d * 1440 + m for d in range(days) for m in PROFILES[profile]]
    money, xp, level = START_MONEY, 0, 1
    plots = []  # dicts: crop, progress (minutes grown), wet_until, last (minute of last update)
    picks = Counter()
    picks_by_band = {}
    level_day = {1: 0}
    wet_hours_by_day = [rng.uniform(6, 36) for _ in range(days + 2)]
    for idx, now in enumerate(checks):
        # 1. grow every plot from its last update to now, only while wet
        for p in plots:
            if p["crop"]:
                wet_minutes = max(0, min(now, p["wet_until"]) - p["last"])
                p["progress"] += wet_minutes
            p["last"] = now
        # 2. harvest + sell
        for p in plots:
            c = p["crop"]
            if c and p["progress"] >= c["minutes"]:
                money += c["price"] * c["units"]
                xp += c["xp"]
                p["crop"] = None
        new_level = level_from_xp(xp)
        for lv in range(level + 1, new_level + 1):
            level_day.setdefault(lv, now / 1440)
        level = new_level
        while len(plots) < plots_for(level):
            plots.append(dict(crop=None, progress=0, wet_until=0, last=now))
        # 3. replant: best money per hour until the check-in where it can be harvested
        future = checks[idx + 1:]
        for p in plots:
            if p["crop"]:
                continue
            best, best_score = None, 0
            for c in CROPS:
                if c["level"] > level or c["seed"] > money:
                    continue
                ready = now + c["minutes"]
                back = next((t for t in future if t >= ready), None)
                if back is None:
                    continue
                score = c["profit"] / (back - now)
                if score > best_score:
                    best, best_score = c, score
            if best:
                money -= best["seed"]
                p.update(crop=best, progress=0)
                picks[best["name"]] += 1
                band = (level - 1) // 10 * 10 + 1
                picks_by_band.setdefault(band, Counter())[best["name"]] += 1
        # 4. water every plot
        day = int(now // 1440)
        for p in plots:
            if p["crop"]:
                p["wet_until"] = now + wet_hours_by_day[day] * 60 * WATER_FACTOR[p["crop"]["water"]]
    return dict(money=money, level=level, level_day=level_day, picks=picks, picks_by_band=picks_by_band)


def main():
    unlock = {c["name"]: c["level"] for c in CROPS}
    used_somewhere = Counter()
    for profile in PROFILES:
        r = run(profile, DAYS)
        used_somewhere.update(r["picks"].keys())
        print(f"\n## {profile}: após {DAYS} dias nível {r['level']}, {r['money']} réis")
        marks = [lv for lv in (5, 10, 15, 20, 25, 30, 36) if lv in r["level_day"]]
        print("dias até o nível: " + ", ".join(f"{lv}: {r['level_day'][lv]:.1f}" for lv in marks))
        for band, cnt in sorted(r["picks_by_band"].items()):
            top = ", ".join(f"{n} {v * 100 // sum(cnt.values())}%" for n, v in cnt.most_common(3))
            print(f"níveis {band}-{band + 9}: {top}")
    never = [c["name"] for c in CROPS if c["name"] not in used_somewhere]
    print("\nculturas que nenhum jogador escolheu:", ", ".join(never) or "nenhuma")
    return never


def check():
    """The balance rules as assertions (the default 90-day run at the proposed curve)."""
    order = {c["name"]: i for i, c in enumerate(CROPS)}
    used = Counter()
    for profile in PROFILES:
        r = run(profile, 90)
        used.update(r["picks"].keys())
        # progression: until the last unlock, the average ladder step planted rises band by band
        avg = [sum(order[n] * v for n, v in cnt.items()) / sum(cnt.values())
               for band, cnt in sorted(r["picks_by_band"].items()) if band <= CROPS[-1]["level"]]
        assert all(b >= a for a, b in zip(avg, avg[1:])), f"{profile}: planting goes back down the ladder {avg}"
        last = CROPS[-1]["level"]
        assert last in r["level_day"], f"{profile}: never unlocks the last crop in 90 days"
    assert all(c["name"] in used for c in CROPS), "some crop is never worth planting"
    print("check ok")


if __name__ == "__main__":
    check() if "--check" in sys.argv else main()
