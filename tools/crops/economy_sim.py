#!/usr/bin/env python3
"""Daily progression: farming + gathering (wood, stone, fish) + spending (plots, repairs), minute by minute.

Compares a player who plays non-stop from 7:00 to 23:00 with a casual one (four 10-minute visits), to check that
progress is smooth: the non-stop player may be ahead, but within a set ratio of the casual player.
All numbers below are proposals (docs/design/crops-balance.md, section 6). Energy costs are decided (section 5).

Also tracks the farm level fed by all work and the gathering crafts (docs/design/levels.md).

Usage: python3 economy_sim.py [days] [biome]     biome: mata, serra, rio, campo (default mata)
       python3 economy_sim.py --check
"""
import math
import random
import sys

from ladder import WATER_FACTOR, build
from progress import level_from_xp, xp_for_level

LEVEL_SCALE = 8  # XP curve multiplier: x8 with rested XP keeps the casual's last crop near day 30

CROPS = build()

# --- Energy (decided, section 5) ---
ENERGY = dict(plant=2, water=1, till=2, cut_small=4, cut_big=8, rock=4, cast=2)
AWAKE_REGEN = 0.5      # energy per minute awake (decided, Lucas 2026-12-06)
SLEEP_REGEN = 1.0      # energy per minute in bed at any hour (night, nap, logged out in bed), times the bed
MAT_BED = 1.1          # the starting bed (esteira); better beds in items_catalogue.py
MAX_NAP_MINUTES = 10   # out of energy with work waiting, the non-stop player lies down this long at most
NAP_UNTIL_SHARE = 0.9  # ... or until the bar is this full
ENERGY_START_MAX = 100
ENERGY_MAX_PER_5_LEVELS = 10
ACTIONS_PER_MINUTE = 20

# --- Gathering (proposal) ---
# Trees and rocks on a farm by biome: (small trees, big trees, rocks). Big trees need the iron axe.
NODES = {"mata": (30, 10, 10), "serra": (15, 5, 30), "rio": (10, 3, 12), "campo": (6, 1, 15)}
WOOD_SMALL, WOOD_BIG, STONE_PER_ROCK = 3, 10, 2
REGROW_DAYS_SMALL, REGROW_DAYS_BIG, ROCK_RESPAWN_DAYS = 3, 7, 2
IRON_AXE_LEVEL = 10
FISH_CATCH_RATE = 0.7
FISH_VALUE = 12          # réis per fish sold (common fish, first rod)
CAST_MINUTES = 0.5       # one cast with the minigame
# Village fair (Tia Lurdinha): sells materials a biome lacks, dear and with a daily limit, so trading with players
# stays the better deal.
FAIR_PRICE = {"wood": 15, "stone": 20}
FAIR_DAILY_LIMIT = 40  # units of each per day

# --- Spending (proposal) ---
START_PLOTS, MAX_PLOTS = 4, 20
PLOT_COST_BASE, PLOT_COST_GROWTH = 40, 1.45  # coins for the k-th extra plot: base * growth^k
PLOT_WOOD = 2                                # clearing also needs a little wood (fence posts)
PLOTS_PER_LEVEL = 0.5                        # the uncle's letter allows +1 plot every 2 levels
# Repairs in unlock order: (name, level, wood, stone). Bridge opens fishing (rio farms fish from day 1).
# Coins: REPAIR_DAYS_OF_INCOME days of what a casual player earns per day at that level (measured with this sim,
# rested XP on, curve x8), so a repair always feels like a goal and money never piles up while repairs remain.
REPAIRS = [
    ("poço", 2, 10, 20), ("cerca", 4, 30, 0), ("celeiro", 7, 60, 30), ("ponte", 10, 50, 40),
    ("monjolo", 13, 40, 60), ("forno", 16, 30, 100), ("casa", 20, 150, 150), ("estufa", 25, 60, 50),
    ("engenho", 30, 120, 80), ("viveiro", 33, 80, 60), ("bica", 36, 60, 120),
]
CASUAL_INCOME_PER_DAY = {2: 200, 4: 700, 7: 1_600, 10: 4_500, 13: 12_000, 16: 20_000, 20: 43_000,
                         25: 100_000, 30: 120_000, 33: 170_000, 36: 200_000}
REPAIR_DAYS_OF_INCOME = 1.5


def repair_coins(level):
    return int(REPAIR_DAYS_OF_INCOME * CASUAL_INCOME_PER_DAY[level])


# --- Level and crafts (proposal, docs/design/levels.md) ---
# The farm level (Nível) is the only gate for the farm: seeds, repairs, tool tiers, energy. Every kind of work feeds
# it: harvests give their crop XP; work outside farming gives SIDE_XP_SHARE of the XP per energy of the newest seed
# unlocked, per energy of the action (base cost, so a better tool never lowers XP). Crafts (ofícios: pesca, cozinha,
# lenha, mineração) measure how well the player does one activity. All four share one curve (cooking uses it too,
# items_catalogue.py); the three gathering crafts grow by base energy spent. Trees and rocks are limited per farm,
# so wood and stone give more craft XP per energy than fishing, which is unlimited.
SIDE_XP_SHARE = 0.1
CRAFT_OF = dict(cut_small="lenha", cut_big="lenha", rock="mineração", cast="pesca")
CRAFT_XP_PER_ENERGY = {"pesca": 0.35, "lenha": 1.0, "mineração": 1.5}
CRAFT_XP_BASE, CRAFT_MAX_LEVEL = 20, 10   # total craft XP for craft level L = CRAFT_XP_BASE x (L - 1)^2
BIOME_CRAFT = {"mata": "lenha", "serra": "mineração", "rio": "pesca"}  # the craft each biome's land favours


def crop_xp_per_energy(level):
    """XP per energy of the newest seed unlocked: planting plus one watering."""
    newest = max((c for c in CROPS if c["level"] <= level), key=lambda c: c["level"])
    return newest["xp"] / (ENERGY["plant"] + ENERGY["water"])


def craft_level(xp):
    level = 1
    while level < CRAFT_MAX_LEVEL and CRAFT_XP_BASE * level ** 2 <= xp:
        level += 1
    return level


# --- Rested XP (proposal): time away fills a bonus pool; harvest XP counts double while it lasts ---
RESTED_SPAN_PER_HOUR = 0.04  # share of the current level's XP span added per offline hour
RESTED_CAP_SPANS = 1.0       # pool holds at most one level span

ALL_DAY = [(7 * 60, 23 * 60)]
CASUAL = [(t, t + 10) for t in (7 * 60 + 30, 12 * 60 + 30, 19 * 60, 22 * 60 + 30)]
START_MONEY = 50


def max_energy(level):
    return ENERGY_START_MAX + ENERGY_MAX_PER_5_LEVELS * (level // 5)


def level_span(level):
    return xp_for_level(level + 1, LEVEL_SCALE) - xp_for_level(level, LEVEL_SCALE)


def waterings(crop, wet_hours):
    return max(1, math.ceil(crop["minutes"] / 60 / (wet_hours * WATER_FACTOR[crop["water"]])))


class Player:
    def __init__(self, sessions, biome, rested, seed):
        self.sessions, self.biome, self.rested_on = sessions, biome, rested
        self.rng = random.Random(seed)
        self.energy, self.money, self.xp, self.level, self.rested = ENERGY_START_MAX, START_MONEY, 0, 1, 0.0
        self.wood = self.stone = self.fish = 0
        self.plots = [dict(crop=None, grown=0, wet_until=0) for _ in range(START_PLOTS)]
        small, big, rocks = NODES[biome]
        self.small_ready = [0] * small  # minute when each node is ready again
        self.big_ready = [0] * big
        self.rock_ready = [0] * rocks
        self.repairs_done = []
        self.extra_plots = 0
        self.earned = 0
        self.fair_bought = {"wood": 0, "stone": 0}
        self.spent_fair = 0
        self.bed = MAT_BED
        self.naps = True
        self.nap_until = 0
        self.nap_minutes = 0
        self.blocked_minutes = 0  # awake, work waiting, no energy, not napping
        self.side_xp_on = True
        self.craft_xp = {craft: 0.0 for craft in set(CRAFT_OF.values())}
        self.xp_by_source = {"lavoura": 0.0, "fora": 0.0}

    # --- hooks (spending_sim.py overrides these to add tools, workshops and other purchases) ---
    def cost(self, action):
        return ENERGY[action]

    def sale_value(self, crop):
        return crop["price"] * crop["units"]

    def regen_rate(self, tod):
        """Awake: AWAKE_REGEN. In bed (night, logged out in bed): SLEEP_REGEN x the bed."""
        return self.awake_regen() if self.awake(tod) else self.sleep_rate()

    def awake_regen(self):
        return AWAKE_REGEN

    def sleep_rate(self):
        return SLEEP_REGEN * self.bed

    def can_cut_big(self):
        return self.level >= IRON_AXE_LEVEL

    def end_of_day(self):
        """Called at 23:59; returns the day's snapshot."""
        return dict(level=self.level, money=self.money, earned=self.earned, wood=self.wood, stone=self.stone,
                    fish=self.fish, plots=len(self.plots), repairs=len(self.repairs_done), nap=self.nap_minutes,
                    blocked=self.blocked_minutes, xp_crops=self.xp_by_source["lavoura"],
                    xp_side=self.xp_by_source["fora"],
                    crafts={craft: craft_level(xp) for craft, xp in self.craft_xp.items()})

    # --- helpers ---
    def awake(self, tod):
        return any(a <= tod < b for a, b in self.sessions)

    def can_fish(self):
        return self.biome == "rio" or "ponte" in self.repairs_done

    def wait_until_back(self, tod, grow):
        ready = tod + grow
        for d in range(4):
            for a, b in sorted(self.sessions):
                t = d * 1440 + a
                if t + (b - a) > ready:
                    return max(ready, t) - tod
        return grow

    def work(self, action):
        """Work outside farming: craft XP, and a share of farm XP (no rested bonus: rest doubles harvests only)."""
        energy, craft = ENERGY[action], CRAFT_OF[action]
        self.craft_xp[craft] += CRAFT_XP_PER_ENERGY[craft] * energy
        if self.side_xp_on:
            amount = SIDE_XP_SHARE * energy * crop_xp_per_energy(self.level)
            self.xp_by_source["fora"] += amount
            self.xp += amount
            self.level = level_from_xp(self.xp, LEVEL_SCALE)

    def gain_xp(self, amount):
        self.xp_by_source["lavoura"] += amount
        bonus = min(self.rested, amount) if self.rested_on else 0
        self.rested -= bonus
        self.xp += amount + bonus
        self.level = level_from_xp(self.xp, LEVEL_SCALE)

    def spend(self, energy):
        if self.energy < energy:
            return False
        self.energy -= energy
        return True

    # --- one minute ---
    def tick(self, minute, wet_hours):
        tod = minute % 1440
        if minute < self.nap_until:
            self.nap(minute)
            return
        self.minute(minute, tod, wet_hours)
        if self.awake(tod) and self.energy < self.farm_reserve() and self.has_work(minute):
            if self.naps:
                self.nap_until = minute + 1 + MAX_NAP_MINUTES
            else:
                self.blocked_minutes += 1

    def nap(self, minute):
        """Lying in bed during the day: no actions, the bed's regen, crops keep growing; up when the bar is full."""
        self.nap_minutes += 1
        cap = max_energy(self.level)
        self.energy = min(cap, self.energy + self.sleep_rate())
        self.grow(minute)
        if self.energy >= cap * NAP_UNTIL_SHARE:
            self.nap_until = minute

    def has_work(self, minute):
        """Something waits for energy: an empty or dry plot, or a tree or rock ready to cut."""
        if any(not p["crop"] or p["wet_until"] <= minute for p in self.plots):
            return True
        nodes = self.small_ready + self.rock_ready + (self.big_ready if self.can_cut_big() else [])
        return any(ready <= minute for ready in nodes)

    def grow(self, minute):
        for p in self.plots:
            if p["crop"] and p["wet_until"] > minute:
                p["grown"] += 1

    def minute(self, minute, tod, wet_hours):
        cap = max_energy(self.level)
        if self.energy < cap:
            self.energy = min(cap, self.energy + self.regen_rate(tod))
        self.grow(minute)
        if not self.awake(tod):
            if self.rested_on:
                cap = RESTED_CAP_SPANS * level_span(self.level)
                self.rested = min(cap, self.rested + RESTED_SPAN_PER_HOUR * level_span(self.level) / 60)
            return
        budget = ACTIONS_PER_MINUTE
        budget = self.farm(minute, tod, wet_hours, budget)
        self.build()
        self.gather(minute, budget)

    def farm(self, minute, tod, wet_hours, budget):
        for p in self.plots:
            c = p["crop"]
            if c and p["grown"] >= c["minutes"] and budget:
                value = self.sale_value(c)
                self.money += value
                self.earned += value
                self.gain_xp(c["xp"])
                p["crop"] = None
                budget -= 1
        for p in self.plots:
            if p["crop"] and p["wet_until"] <= minute and budget and self.spend(self.cost("water")):
                p["wet_until"] = minute + wet_hours * 60 * WATER_FACTOR[p["crop"]["water"]]
                budget -= 1
        for p in self.plots:
            if p["crop"] or budget < 2:
                continue
            best, best_score = None, 0
            for c in CROPS:
                if c["level"] > self.level or c["seed"] > self.money:
                    continue
                energy = self.cost("plant") + self.cost("water") * waterings(c, wet_hours)
                hours = max(self.wait_until_back(tod, c["minutes"]) / 60, energy / (self.awake_regen() * 60))
                if c["profit"] / hours > best_score:
                    best, best_score = c, c["profit"] / hours
            if not best or not self.spend(self.cost("plant") + self.cost("water")):
                break
            self.money -= best["seed"]
            self.earned -= best["seed"]
            p.update(crop=best, grown=0, wet_until=minute + wet_hours * 60 * WATER_FACTOR[best["water"]])
            budget -= 2
        return budget

    def build(self):
        allowed = min(MAX_PLOTS, START_PLOTS + int(self.level * PLOTS_PER_LEVEL))
        while len(self.plots) < allowed:
            cost = int(PLOT_COST_BASE * PLOT_COST_GROWTH ** self.extra_plots)
            if self.money < cost or self.wood < PLOT_WOOD or not self.spend(self.cost("till")):
                break
            self.money -= cost
            self.wood -= PLOT_WOOD
            self.extra_plots += 1
            self.plots.append(dict(crop=None, grown=0, wet_until=0))
        for name, level, wood, stone in REPAIRS:
            coins = repair_coins(level)
            if name in self.repairs_done:
                continue
            if self.level >= level:
                self.buy_at_fair("wood", wood - self.wood, coins)
                self.buy_at_fair("stone", stone - self.stone, coins)
            if self.level >= level and self.wood >= wood and self.stone >= stone and self.money >= coins:
                self.wood -= wood
                self.stone -= stone
                self.money -= coins
                self.repairs_done.append(name)
            break  # repairs go in order

    def buy_at_fair(self, kind, missing, keep_coins):
        units = min(missing, FAIR_DAILY_LIMIT - self.fair_bought[kind],
                    max(0, self.money - keep_coins) // FAIR_PRICE[kind])
        if units <= 0:
            return
        cost = units * FAIR_PRICE[kind]
        self.money -= cost
        self.spent_fair += cost
        self.fair_bought[kind] += units
        setattr(self, kind, getattr(self, kind) + units)

    def farm_reserve(self):
        return self.cost("plant") + self.cost("water") * 2

    def gather(self, minute, budget):
        for nodes, action, gain, kind in ((self.small_ready, "cut_small", WOOD_SMALL, "wood"),
                                          (self.big_ready, "cut_big", WOOD_BIG, "wood"),
                                          (self.rock_ready, "rock", STONE_PER_ROCK, "stone")):
            energy = self.cost(action)
            if nodes is self.big_ready and not self.can_cut_big():
                continue
            regrow = {id(self.small_ready): REGROW_DAYS_SMALL, id(self.big_ready): REGROW_DAYS_BIG,
                      id(self.rock_ready): ROCK_RESPAWN_DAYS}[id(nodes)] * 1440
            for i, ready in enumerate(nodes):
                if ready > minute or not budget or self.energy - energy < self.farm_reserve():
                    continue
                self.spend(energy)
                self.work(action)
                nodes[i] = minute + regrow
                setattr(self, kind, getattr(self, kind) + gain)
                budget -= 1
        if self.can_fish():
            casts = int(1 / CAST_MINUTES)
            for _ in range(casts):
                if self.energy - self.cost("cast") < self.farm_reserve():
                    break
                self.spend(self.cost("cast"))
                self.work("cast")
                if self.rng.random() < FISH_CATCH_RATE:
                    self.money += FISH_VALUE
                    self.earned += FISH_VALUE
                    self.fish += 1


def run(sessions, days, biome="mata", rested=True, seed=1, player_class=Player):
    rng = random.Random(seed)
    wet = [rng.uniform(6, 36) for _ in range(days + 1)]
    p = player_class(sessions, biome, rested, seed)
    days_out = []
    for minute in range(days * 1440):
        p.tick(minute, wet[minute // 1440])
        if minute % 1440 == 1439:
            p.fair_bought = {"wood": 0, "stone": 0}
            days_out.append(p.end_of_day())
    return days_out


def report(days, biome, rested=True):
    a, c = run(ALL_DAY, days, biome, rested), run(CASUAL, days, biome, rested)
    print(f"\n## bioma {biome}, descanso {'ligado' if rested else 'desligado'}")
    print("| Dia | Nível (todo dia / casual) | Razão | Réis no bolso | Canteiros | Consertos | Madeira / pedra (todo dia) |")
    print("|---|---|---|---|---|---|---|")
    for d in (1, 3, 7, 14, 30, 60):
        if d > days:
            continue
        x, y = a[d - 1], c[d - 1]
        print(f"| {d} | {x['level']} / {y['level']} | {x['level'] / y['level']:.1f}× | {x['money']} / {y['money']} | "
              f"{x['plots']} / {y['plots']} | {x['repairs']} / {y['repairs']} | {x['wood']} / {x['stone']} |")
    first = {name: next((i + 1 for i, d in enumerate(r) if d["level"] >= CROPS[-1]["level"]), None)
             for name, r in (("todo dia", a), ("casual", c))}
    print(f"último cultivo (nível {CROPS[-1]['level']}) liberado no dia: {first}")
    print(f"XP de fora da lavoura no dia 14: {side_share(a[13]):.0%} (todo dia) / {side_share(c[13]):.0%} (casual)")
    print("| Ofício | Nível 5 no dia (todo dia / casual) | Nível 10 no dia (todo dia / casual) |")
    print("|---|---|---|")
    for craft in CRAFT_XP_PER_ENERGY:
        print(f"| {craft} | {craft_day(a, craft, 5)} / {craft_day(c, craft, 5)} | "
              f"{craft_day(a, craft, 10)} / {craft_day(c, craft, 10)} |")
    return a, c


def side_share(day):
    return day["xp_side"] / (day["xp_side"] + day["xp_crops"])


def craft_day(days_out, craft, level):
    return next((i + 1 for i, d in enumerate(days_out) if d["crafts"][craft] >= level), "—")


def check():
    a, c = run(ALL_DAY, 60), run(CASUAL, 60)
    for d in (3, 7, 14, 30):
        ratio = a[d - 1]["level"] / c[d - 1]["level"]
        assert ratio <= 2.05, f"day {d}: non-stop player is {ratio:.1f}x the casual's level (target ≤ 2x)"
    casual_last = next((i + 1 for i, d in enumerate(c) if d["level"] >= CROPS[-1]["level"]), None)
    assert casual_last and 20 <= casual_last <= 45, f"casual unlocks the last crop on day {casual_last} (target 20–45)"
    for biome, craft in BIOME_CRAFT.items():
        fast, slow = run(ALL_DAY, 60, biome), run(CASUAL, 60, biome)
        day_fast, day_slow = craft_day(fast, craft, CRAFT_MAX_LEVEL), craft_day(slow, craft, CRAFT_MAX_LEVEL)
        assert day_fast != "—" and day_fast >= 10, f"{biome}: non-stop masters {craft} on day {day_fast} (target ≥ 10)"
        assert day_slow != "—" and 14 <= day_slow <= 45, f"{biome}: casual masters {craft} on day {day_slow} (14–45)"
    print("check ok")


if __name__ == "__main__":
    if "--check" in sys.argv:
        check()
    else:
        days = int(sys.argv[1]) if len(sys.argv) > 1 else 60
        biome = sys.argv[2] if len(sys.argv) > 2 else "mata"
        report(days, biome, rested=False)
        report(days, biome, rested=True)
