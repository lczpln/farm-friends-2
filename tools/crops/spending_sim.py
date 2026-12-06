#!/usr/bin/env python3
"""economy_sim.py plus everything to buy beyond plots and repairs (items_catalogue.py, docs/design/economy-balance.md).

Same two players (non-stop 7:00-23:00, casual four 10-minute visits), same farming, gathering and repairs. On top:
tools by tier (less energy, big trees), beds (sleep regen x bed; the non-stop player naps when out of energy), animals with shelters and feed, fruit
trees, workshops and their slots (food workshops sell processed crops for more), and village donations as the
endless sink. The player buys the next thing as soon as it is unlocked and they still keep a seed reserve.

Usage: python3 spending_sim.py [days] [biome]    prints the tables of economy-balance.md section 3
       python3 spending_sim.py --check            asserts the economy rules
"""
import sys

import items_catalogue as cat
from economy_sim import ALL_DAY, CASUAL, REPAIRS, Player, max_energy, repair_coins, run

RESERVE_DAYS = 0.5       # coins kept back for seeds before buying anything (days of income at the player's level)
DONATE_KEEP_DAYS = 2     # with donations on, the player keeps this many days of their own income and donates the rest
INCOME_WINDOW = 3        # days averaged for "own income"
CHECK_DAYS = (7, 14, 30)
MAX_NAP_MINUTES = 10     # a short nap: lie down, come back when the bar is (nearly) full or after this long
NAP_UNTIL_SHARE = 0.9


class Spender(Player):
    donate = True
    naps = True
    awake_regen = cat.AWAKE_REGEN
    sleep_regen = cat.SLEEP_REGEN

    def __init__(self, sessions, biome, rested, seed):
        super().__init__(sessions, biome, rested, seed)
        self.tool_tier = {tool: 0 for tool in cat.TOOLS}
        self.bed = cat.BEDS[0][5]
        self.owned = set()            # goal names bought
        self.shelter_cap = [0] * len(cat.ANIMALS)
        self.herd = [0] * len(cat.ANIMALS)
        self.trees = []               # (tree index, day planted)
        self.workshops = set()
        self.slots = {}               # food workshop -> slots
        self.processed_today = {}
        self.upkeep = 0.0
        self.spent = 0                # réis spent on catalogue goods (not seeds, plots or repairs)
        self.spent_by = {}            # kind -> réis
        self.side_income = 0          # animals + fruit trees, net of feed and upkeep
        self.processing_bonus = 0     # extra réis from selling crops processed
        self.purchase_days = []
        self.donated = 0
        self.daily_earned = []
        self.was_awake = False
        self.nap_until = 0
        self.nap_minutes = 0
        self.blocked_minutes = 0
        self.day = 0
        self.first_session = min(a for a, _ in sessions)

    # --- hooks into economy_sim.Player ---
    def cost(self, action):
        base = super().cost(action)
        for tool, actions in cat.TOOL_ACTIONS.items():
            if action in actions:
                return base * cat.TOOL_TIERS[self.tool_tier[tool]][5]
        return base

    def can_cut_big(self):
        return self.tool_tier["machado"] >= 1

    def sale_value(self, crop):
        value = super().sale_value(crop)
        shop = cat.PROCESSING.get(crop["name"])
        if not shop or not self.has_workshop(shop):
            return value
        hours = next(h for out, w, _i, h, _m in cat.WORKSHOP_OUTPUTS if w.lower() == shop or
                     (shop == "forno" and out == "Café torrado"))
        capacity = self.slots.get(shop, 1) * 24 / hours
        done = self.processed_today.get(shop, 0)
        units = min(crop["units"], max(0, capacity - done))
        self.processed_today[shop] = done + units
        bonus = units * crop["price"] * (cat.FOOD_MARKUP - 1)
        self.processing_bonus += bonus
        return value + bonus

    def regen_rate(self, tod):
        """Awake: the base rate. Asleep in bed (night, a nap, or logged out in bed): the bed's rate."""
        return self.sleep_rate() if not self.awake(tod) else self.awake_regen

    def sleep_rate(self):
        return self.sleep_regen * self.bed

    def tick(self, minute, wet_hours):
        tod = minute % 1440
        if minute < self.nap_until:
            self.nap(minute)
            return
        awake = self.awake(tod)
        if awake and not self.was_awake and tod == self.first_session:
            self.wake_up()
        self.was_awake = awake
        super().tick(minute, wet_hours)
        if awake and self.energy < self.farm_reserve() and self.has_work(minute):
            if self.naps:
                self.nap_until = minute + 1 + MAX_NAP_MINUTES
            else:
                self.blocked_minutes += 1

    def nap(self, minute):
        """Lying in bed during the day: no actions, the bed's regen, crops keep growing; up when the bar is full."""
        self.nap_minutes += 1
        cap = max_energy(self.level)
        self.energy = min(cap, self.energy + self.sleep_rate())
        for p in self.plots:
            if p["crop"] and p["wet_until"] > minute:
                p["grown"] += 1
        if self.energy >= cap * NAP_UNTIL_SHARE:
            self.nap_until = minute

    def has_work(self, minute):
        """Something waits for energy: an empty or dry plot, or a tree or rock ready to cut."""
        if any(not p["crop"] or p["wet_until"] <= minute for p in self.plots):
            return True
        nodes = self.small_ready + self.rock_ready + (self.big_ready if self.can_cut_big() else [])
        return any(ready <= minute for ready in nodes)

    def build(self):
        super().build()
        self.shop()

    # --- the day ---
    def wake_up(self):
        income = sum(n * cat.animal_net_per_day(a) for n, a in zip(self.herd, cat.ANIMALS))
        income += sum(cat.tree_net_per_day(cat.TREES[i]) for i, planted in self.trees
                      if self.day - planted >= cat.TREES[i][3])
        income -= self.upkeep
        self.money += int(income)
        self.earned += int(income)
        self.side_income += int(income)
        if self.day and self.day % cat.OFFSPRING_EVERY_DAYS == 0:
            self.herd = [min(cap, n + 1) if n else 0 for n, cap in zip(self.herd, self.shelter_cap)]

    def end_of_day(self):
        snap = super().end_of_day()
        earned_today = self.earned - sum(self.daily_earned)
        self.daily_earned.append(earned_today)
        income = max(1, sum(self.daily_earned[-INCOME_WINDOW:]) / len(self.daily_earned[-INCOME_WINDOW:]))
        if self.donate and self.money > DONATE_KEEP_DAYS * income:
            gift = int(self.money - DONATE_KEEP_DAYS * income)
            self.money -= gift
            self.donated += gift
        snap.update(side=self.side_income, processing=int(self.processing_bonus), spent_by=dict(self.spent_by),
                    money=int(self.money), income=income, spent=self.spent, donated=self.donated,
                    tier=self.donation_tier(), herd=sum(self.herd), trees=len(self.trees), bed=self.bed,
                    tools=sum(self.tool_tier.values()), nap=self.nap_minutes, blocked=self.blocked_minutes, last_buy=self.purchase_days[-1] if self.purchase_days else 0,
                    buys_today=sum(1 for d in self.purchase_days if d == self.day))
        self.day += 1
        self.processed_today = {}
        return snap

    def donation_tier(self):
        tier, total = 0, 0
        while total + cat.donation_tier_cost(tier) <= self.donated:
            total += cat.donation_tier_cost(tier)
            tier += 1
        return tier

    # --- shopping ---
    def has_workshop(self, name):
        return name in self.workshops or name in self.repairs_done

    def pending_repair_coins(self):
        for name, level, _w, _s in REPAIRS:
            if name not in self.repairs_done:
                return repair_coins(level) if self.level >= level else 0
        return 0

    def budget(self):
        return self.money - RESERVE_DAYS * cat.day(self.level) - self.pending_repair_coins()

    def pay(self, coins, wood=0, stone=0, kind="outro"):
        if coins > self.budget() or self.wood < wood or self.stone < stone:
            return False
        self.money -= coins
        self.wood -= wood
        self.stone -= stone
        self.spent += coins
        self.spent_by[kind] = self.spent_by.get(kind, 0) + coins
        self.purchase_days.append(self.day)
        return True

    def shop(self):
        for kind, name, level, coins, wood, stone, effect in GOALS:
            if name in self.owned or level > self.level:
                continue
            if effect[0] == "shelter" and self.shelter_cap[effect[1]] >= effect[2]:
                continue
            if effect[0] == "tool" and self.tool_tier[effect[1]] != effect[2] - 1:
                continue
            if self.pay(coins, wood, stone, kind):
                self.owned.add(name)
                self.apply(effect)
        for i, a in enumerate(cat.ANIMALS):
            while self.herd[i] < self.shelter_cap[i] and self.pay(cat.price(a[4], a[1]), kind="animal"):
                self.herd[i] += 1
        for i, t in enumerate(cat.TREES):
            planted = sum(1 for j, _ in self.trees if j == i)
            while t[1] <= self.level and planted < t[6] and self.pay(cat.price(t[2], t[1]), kind="árvore"):
                self.trees.append((i, self.day))
                planted += 1
        for shop, slots in list(self.slots.items()):
            if slots < cat.WORKSHOP_MAX_SLOTS and self.pay(cat.slot_price(WORKSHOP_LEVEL[shop], slots - 1), kind="vaga de oficina"):
                self.slots[shop] = slots + 1

    def apply(self, effect):
        kind = effect[0]
        if kind == "tool":
            self.tool_tier[effect[1]] = effect[2]
        elif kind == "bed":
            self.bed = max(self.bed, effect[1])
        elif kind == "shelter":
            self.shelter_cap[effect[1]] = effect[2]
        elif kind == "workshop":
            self.workshops.add(effect[1])
        elif kind == "utility":
            self.upkeep += effect[1]
        for shop in set(cat.PROCESSING.values()):
            if self.has_workshop(shop):
                self.slots.setdefault(shop, 1)


WORKSHOP_LEVEL = {**{name: level for name, level, _w, _s in REPAIRS}, **{w[0]: w[1] for w in cat.WORKSHOPS}}
GOALS = sorted(cat.goals(), key=lambda g: (g[2], g[3]))


class Saver(Spender):
    """Same player, but never donates: shows how much money the finite sinks leave in the pocket."""
    donate = False


def both(days, biome, cls):
    return run(ALL_DAY, days, biome, player_class=cls), run(CASUAL, days, biome, player_class=cls)


def report(days, biome):
    a, c = both(days, biome, Saver)
    print(f"\n## bioma {biome}: sem doações (só os gastos com fim)")
    print("| Dia | Nível (todo dia / casual) | Ganho no dia | Gasto em itens (total) | No bolso | Bolso em dias de ganho |"
          " Animais | Árvores | Ferramentas (tiers) | Cama |")
    print("|---|---|---|---|---|---|---|---|---|---|")
    for d in (1, 3, 7, 14, 30, 60):
        if d > days:
            continue
        x, y = a[d - 1], c[d - 1]
        print(f"| {d} | {x['level']} / {y['level']} | {x['income']:,.0f} / {y['income']:,.0f} | "
              f"{x['spent']:,} / {y['spent']:,} | {x['money']:,} / {y['money']:,} | "
              f"{x['money'] / x['income']:.1f} / {y['money'] / y['income']:.1f} | {x['herd']} / {y['herd']} | "
              f"{x['trees']} / {y['trees']} | {x['tools']} / {y['tools']} | {x['bed']}× / {y['bed']}× |")
    gaps = longest_gap(c, min(days, 30))
    print(f"casual: maior intervalo sem compra nova até o dia {min(days, 30)}: {gaps} dias")
    a2, c2 = both(days, biome, Spender)
    print(f"\n## bioma {biome}: com doações (guarda {DONATE_KEEP_DAYS} dias de ganho, doa o resto)")
    print("| Dia | Doado (todo dia / casual) | Faixa do Livro de Ouro |")
    print("|---|---|---|")
    for d in (3, 7, 14, 30, 60):
        if d <= days:
            x, y = a2[d - 1], c2[d - 1]
            print(f"| {d} | {x['donated']:,} / {y['donated']:,} | {x['tier']} / {y['tier']} |")
    print(f"nível dia 30 com doações: {a2[min(days, 30) - 1]['level']} / {c2[min(days, 30) - 1]['level']}")
    return a, c


def longest_gap(days_out, until):
    buys = [d for d in range(until) if days_out[d]["buys_today"]]
    marks = [0] + buys + [until]
    return max(b - a for a, b in zip(marks, marks[1:])) if buys else until


def check():
    a, c = both(60, "mata", Saver)
    for d in (3, 7, 14, 30):
        ratio = a[d - 1]["level"] / c[d - 1]["level"]
        assert ratio <= 2.05, f"day {d}: non-stop level is {ratio:.1f}x the casual's (target <= 2x)"
    for d in CHECK_DAYS:
        for who, r in (("non-stop", a), ("casual", c)):
            pocket = r[d - 1]["money"] / r[d - 1]["income"]
            assert pocket <= POCKET_LIMIT[d], f"day {d}: {who} keeps {pocket:.1f} days of income (limit {POCKET_LIMIT[d]})"
    gap = longest_gap(c, 30)
    assert gap <= 3, f"casual goes {gap} days without anything new to buy (target <= 3)"
    casual_last = next((i + 1 for i, d in enumerate(c) if d["level"] >= 36), None)
    assert casual_last and 20 <= casual_last <= 45, f"casual unlocks the last crop on day {casual_last}"
    print("check ok")


POCKET_LIMIT = {7: 3, 14: 4, 30: 8}

if __name__ == "__main__":
    if "--check" in sys.argv:
        check()
    else:
        report(int(sys.argv[1]) if len(sys.argv) > 1 else 30, sys.argv[2] if len(sys.argv) > 2 else "mata")
