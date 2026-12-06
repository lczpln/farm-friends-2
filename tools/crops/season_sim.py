#!/usr/bin/env python3
"""Crop seasons against the crop ladder (docs/design/crop-seasons.md).

Same model as sim.py (real-time growth while wet, the player replants the crop that pays most until the check-in
where they can harvest it), plus seasons.py: growth speed by biome and real calendar month. Compares each biome
and start month with a world without seasons.

Usage: python3 season_sim.py [days]   |   python3 season_sim.py --check
"""
import random
import sys
from collections import Counter

import sim
from ladder import WATER_FACTOR, build
from progress import level_from_xp, plots_for
from seasons import BIOME_TEMP, speed

CROPS = build()
DAYS = int(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1].isdigit() else 60
DAYS_PER_MONTH = 365 / 12
START_MONTHS = (1, 4, 7, 10)  # players join at any time of year
PROFILES = ("casual (4 olhadas/dia)", "mínimo (2 olhadas/dia)")
LAST_CROP_LEVEL = CROPS[-1]["level"]
MAX_EXTRA_DAYS = {"casual (4 olhadas/dia)": 4, "mínimo (2 olhadas/dia)": 6}  # to the last crop, vs no seasons
MAX_MONEY_LOSS = 0.15    # share of the no-season money after DAYS
NIGHT_CROP_MINUTES = 8 * 60  # a crop this long covers a night or a working day


def month_of(minute, start_month):
    return (start_month - 1 + int(minute / 1440 / DAYS_PER_MONTH)) % 12 + 1


def run(profile, days, biome, start_month, seasons=True, seed=1):
    rng = random.Random(seed)
    checks = [d * 1440 + m for d in range(days) for m in sim.PROFILES[profile]]
    money, xp, level = sim.START_MONEY, 0, 1
    plots, level_day, picks = [], {1: 0}, Counter()
    wet = [rng.uniform(6, 36) for _ in range(days + 2)]

    def rate(crop, minute):
        return speed(crop["name"], biome, month_of(minute, start_month)) if seasons else 1

    for idx, now in enumerate(checks):
        for p in plots:
            if p["crop"]:
                p["progress"] += max(0, min(now, p["wet_until"]) - p["last"]) * rate(p["crop"], p["last"])
            p["last"] = now
        for p in plots:
            c = p["crop"]
            if c and p["progress"] >= c["minutes"]:
                money += c["price"] * c["units"]
                xp += c["xp"]
                p["crop"] = None
        new_level = level_from_xp(xp, sim.LEVEL_SCALE)
        for lv in range(level + 1, new_level + 1):
            level_day.setdefault(lv, now / 1440)
        level = new_level
        while len(plots) < plots_for(level):
            plots.append(dict(crop=None, progress=0, wet_until=0, last=now))
        future = checks[idx + 1:]
        for p in plots:
            if p["crop"]:
                continue
            best, best_score = None, 0
            for c in CROPS:
                if c["level"] > level or c["seed"] > money:
                    continue
                back = next((t for t in future if t >= now + c["minutes"] / rate(c, now)), None)
                if back is None:
                    continue
                score = c["profit"] / (back - now)
                if score > best_score:
                    best, best_score = c, score
            if best:
                money -= best["seed"]
                p.update(crop=best, progress=0)
                picks[(best["name"], rate(best, now) == 1)] += 1
        day = int(now // 1440)
        for p in plots:
            if p["crop"]:
                p["wet_until"] = now + wet[day] * 60 * WATER_FACTOR[p["crop"]["water"]]
    return dict(level_day=level_day, money=money, picks=picks)


def table(days):
    rows = []
    for profile in PROFILES:
        base = run(profile, days, "rio", 1, seasons=False)
        for biome in BIOME_TEMP:
            for start in START_MONTHS:
                r = run(profile, days, biome, start)
                last = r["level_day"].get(LAST_CROP_LEVEL, float("inf"))
                base_last = base["level_day"].get(LAST_CROP_LEVEL, float("inf"))
                total = sum(r["picks"].values())
                slow = sum(v for (n, full), v in r["picks"].items() if not full)
                rows.append(dict(profile=profile, biome=biome, start=start, extra=last - base_last,
                                 loss=1 - r["money"] / base["money"], slow_share=slow / total))
    return rows


def main():
    print(f"| Jogador | Bioma | Começa no mês | Dias a mais até o café | Dinheiro em {DAYS} d | Plantios abaixo da velocidade cheia |")
    print("|---|---|---|---|---|---|")
    for r in table(DAYS):
        print(f"| {r['profile'].split()[0]} | {r['biome']} | {r['start']} | {r['extra']:+.1f} | "
              f"{-r['loss'] * 100:+.0f} % | {r['slow_share'] * 100:.0f} % |")


def check():
    # every biome, every month: some unlocked night-long crop grows at full speed, or players who look twice a day
    # lose their crop (found in the first pass: serra winter cost them 30 % of their money)
    night = [c["name"] for c in CROPS if c["minutes"] >= NIGHT_CROP_MINUTES]
    for biome in BIOME_TEMP:
        for month in range(1, 13):
            assert any(speed(n, biome, month) == 1 for n in night), f"{biome} month {month}: no full-speed night crop"
    rows = table(60)
    for r in rows:
        tag = f"{r['profile']} {r['biome']} month {r['start']}"
        assert r["extra"] <= MAX_EXTRA_DAYS[r["profile"]], f"{tag}: last crop {r['extra']:.1f} days later"
        assert r["loss"] <= MAX_MONEY_LOSS, f"{tag}: money -{r['loss'] * 100:.0f} %"
    print("check ok")


if __name__ == "__main__":
    check() if "--check" in sys.argv else main()
