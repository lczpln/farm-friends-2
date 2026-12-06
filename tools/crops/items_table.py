#!/usr/bin/env python3
"""Prints the price tables of docs/design/economy-balance.md from items_catalogue.py. Usage: python3 items_table.py"""
import items_catalogue as cat
from economy_sim import REPAIRS, repair_coins


def r(x):
    return f"{x:,.0f}".replace(",", ".")


def table(header, rows):
    print("| " + " | ".join(header) + " |")
    print("|" + "---|" * len(header))
    for row in rows:
        print("| " + " | ".join(str(c) for c in row) + " |")
    print()


print("### DAY by level (one day of a casual player's income)\n")
table(["Level"] + [str(lv) for lv in (2, 5, 8, 10, 13, 15, 18, 20, 25, 30, 36)],
      [["1 DAY (réis)"] + [r(cat.day(lv)) for lv in (2, 5, 8, 10, 13, 15, 18, 20, 25, 30, 36)]])

print("### Tools (price per tool at the village blacksmith)\n")
table(["Tier", "Level", "DAY", "Blacksmith (réis)", "At your own forge", "Energy of its work"],
      [[n, lv, d, r(cat.tool_price(i)), f"{r(cat.tool_price(i) * cat.OWN_FORGE_COIN_SHARE)} + {bars} bars + {coal} charcoal",
        f"×{f}"] for i, (n, lv, d, bars, coal, f) in enumerate(cat.TOOL_TIERS) if i])
table(["Tool"] + [t[0] for t in cat.TOOL_TIERS],
      [[name] + list(tiers) for name, tiers in cat.TOOLS.values()])

print("### Beds\n")
table(["Bed", "Level", "DAY", "Réis", "Planks", "Wool", "Sleep regen"],
      [[n, lv, d, r(cat.price(d, lv)), p, w, f"×{m}"] for n, lv, d, p, w, m in cat.BEDS])

print("### Farm animals\n")
rows = []
for a in cat.ANIMALS:
    name, lv, shelter, sd, ad, prod, every, gross, feed = a
    net = cat.animal_net_per_day(a)
    price = cat.price(ad, lv)
    unit = cat.nice(cat.day(lv) * gross * every)
    rows.append([name, lv, f"{shelter} {r(cat.shelter_price(a, 0))}", r(price), f"{prod}: 1 every {every} d, {r(unit)}",
                 f"{feed:.0%}", r(net), f"{price / net:.0f} d"])
table(["Animal", "Level", "Shelter (for 4)", "Price", "Makes (value)", "Bought feed", "Net / day", "Pays back in"],
      rows)
table(["Shelter size", "Holds", "Cost", "Level"],
      [[i + 1, cap, f"×{f} the shelter", f"+{after}"] for i, (cap, f, after) in enumerate(cat.SHELTER_SIZES)])
table(["Utility animal", "Level", "Where", "Réis", "Upkeep / day", "What for"],
      [[n, lv, s, r(cat.price(d, lv)), r(cat.day(lv) * u), what] for n, lv, s, d, u, what in cat.UTILITY_ANIMALS])
table(["Dog training", "Level", "Réis"],
      [[f"alert {i + 1}", lv, r(cat.price(d, lv))] for i, (lv, d) in enumerate(cat.DOG_TRAINING)])

print("### Fruit trees\n")
table(["Tree", "Level", "Sapling", "First fruit", "Harvest every", "Per harvest", "Net / day (with season)",
       "Pays back in", "Max"],
      [[n, lv, r(cat.price(d, lv)), f"{first} d", f"{every} d", r(cat.day(lv) * g), r(cat.tree_net_per_day(t)),
        f"{first + cat.price(d, lv) / cat.tree_net_per_day(t):.0f} d", mx]
       for t in cat.TREES for n, lv, d, first, every, g, mx in [t]])

print("### Workshops (not in the repair list) and slots\n")
table(["Workshop", "Level", "Réis", "Wood", "Stone", "2nd slot", "3rd slot", "4th slot"],
      [[n, lv, r(cat.price(d, lv)), w, s] + [r(cat.slot_price(lv, k)) for k in range(3)]
       for n, lv, d, w, s in cat.WORKSHOPS])
table(["Output", "Workshop", "In", "Time", "Out"],
      [[o, w, i, f"{h:g} h", m] for o, w, i, h, m in cat.WORKSHOP_OUTPUTS])

print("### Materials\n")
table(["Material", "Shop pays", "Fair asks"], [[n, s, f] for n, s, f in cat.MATERIALS.values()])

print("### Mané's repairs\n")
table(["Repair", "Level", "Réis", "Wood", "Stone", "Mané's time"],
      [[n, lv, r(repair_coins(lv)), w, s, f"{cat.REPAIR_HOURS[n]} h" if cat.REPAIR_HOURS[n] else "instant"]
       for n, lv, w, s in REPAIRS])

print("### Food (all known from the start; making a dish needs its cooking level)\n")
table(["Dish", "Cooking level", "Ingredients", "Energy", "Buff kind", "Buff", "Lasts"],
      [[d, lv or "—", i, e, k, b, f"{h} h" if h else "—"] for d, lv, i, e, k, b, h in cat.RECIPES])
table(["Cooking level"] + [str(lv) for lv in range(2, cat.COOKING_MAX_LEVEL + 1)],
      [["Total cooking XP"] + [cat.cooking_xp_for_level(lv) for lv in range(2, cat.COOKING_MAX_LEVEL + 1)],
       ["XP per dish of that level"] + [cat.cooking_xp_per_dish(lv) for lv in range(2, cat.COOKING_MAX_LEVEL + 1)]])

print("### Fair\n")
table(["Item", "Price"], cat.FAIR)

print("### Decoration\n")
table(["Family", "Examples", "DAY at the player's level"], cat.DECOR_FAMILIES)

print("### Livro de Ouro (village donations)\n")
table(["Tier"] + [str(t + 1) for t in range(0, 16, 3)],
      [["Cost (réis)"] + [r(cat.donation_tier_cost(t)) for t in range(0, 16, 3)]])
