#!/usr/bin/env python3
"""Prints the crop table of docs/design/crops-balance.md. Usage: python3 tools/crops/table.py"""
from ladder import build, waterings


def fmt(minutes):
    return f"{minutes} min" if minutes < 60 else f"{minutes / 60:g} h"


print("| Crop | Grow time | Unlock level | Seed | Sell / unit | Units | Profit / harvest | Profit / h | XP | XP / h | Waterings |")
print("|---|---|---|---|---|---|---|---|---|---|---|")
for r in build():
    h = r["minutes"] / 60
    print(f"| {r['name']} | {fmt(r['minutes'])} | {r['level']} | {r['seed']} | {r['price']} | {r['units']} | "
          f"{r['profit']} | {r['profit'] / h:.0f} | {r['xp']} | {r['xp'] / h:.0f} | {waterings(r)} |")
