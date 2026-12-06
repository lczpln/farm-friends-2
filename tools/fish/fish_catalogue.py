"""Fish of farm-friends-2: species, spots, rods, prices and XP (proposal, docs/design/fishing-balance.md).

python3 tools/fish/fish_catalogue.py          prints the tables of the doc
python3 tools/fish/fish_catalogue.py --check  asserts the balance rules below

Rules the numbers follow:
- Fishing is a side income: with the best rod a player owns, the best spot pays 15-35 % of what farming pays per
  energy at the level that rod unlocks (farming = newest crop's profit per energy, crops-balance.md table). Early on
  (bamboo rod, level 1) it may pay more than the first crops: that is the river biome's advantage (design section 3).
- Every new rod tier raises the best spot's value per energy (a reason to buy it) through the fish it opens.
- Rarer and harder fish pay more, so a rare catch feels like a prize.
"""
import sys

# --- Fixed inputs from the other design docs ---
CAST_ENERGY = 2            # economy_sim.ENERGY["cast"] (PR 8)
CATCH_RATE = 0.7           # economy_sim.FISH_CATCH_RATE: share of bites landed by a fair player
# Farming réis per energy of the newest crop at a level: profit / (plant 2 + waterings), crops-balance.md section 3.
FARM_REIS_PER_ENERGY = {1: 3, 8: 28, 18: 307, 30: 1370}

# --- Rods (Lucas 2026-12-06: a bamboo rod to start, no level needed; the rest are PR 7's tool tiers) ---
RODS = [  # (id, name, farm level, ring width factor)
    ("bambu", "Vara de bambu", 1, 1.00),
    ("ferro", "Vara de ferro", 8, 1.15),
    ("aco", "Vara de aço", 18, 1.30),
    ("temperado", "Vara de aço temperado", 30, 1.45),
]
ROD_RANK = {r[0]: i for i, r in enumerate(RODS)}

# --- Spots: opened by the fishing craft (pesca 1-10, levels.md) ---
SPOTS = [  # (id, name, pesca level, where)
    ("rio", "Rio (quintal do rio ou ponte)", 1, "rio farms from day 1; everyone after the bridge repair"),
    ("corredeira", "Corredeira", 3, "serra streams"),
    ("lagoa", "Lagoa", 5, "mata lagoon"),
    ("barco", "Barco do Seu Zeca", 7, "group boat on the big river, 2-4 players"),
]

# Minigame kinds from the prototype (docs/design/prototypes/pesca.html): calm, deep, jump, vanish, heavy; plus
# 'nibble' (short steps back and forth) and 'strike' (sudden bursts) for the new species.
FISH = [
    # id, name, kind, stars (difficulty 1-5), rod min, size cm, price (réis, quality ★), {spot: weight day / night},
    # rarity (as the player sees it)
    ("lambari", "Lambari", "calm", 1, "bambu", (8, 15), 8, {"rio": (40, 10), "corredeira": (30, 20)}, "comum"),
    ("tilapia", "Tilápia", "calm", 1, "bambu", (20, 35), 14, {"rio": (30, 10), "lagoa": (30, 15)}, "comum"),
    ("cara", "Cará", "nibble", 1, "bambu", (10, 20), 12, {"rio": (10, 5), "lagoa": (30, 20)}, "comum"),
    ("piau", "Piau", "nibble", 2, "bambu", (20, 40), 18, {"rio": (20, 15), "corredeira": (15, 10), "barco": (25, 15)},
     "comum"),
    ("cascudo", "Cascudo", "deep", 2, "bambu", (15, 30), 20, {"corredeira": (35, 35)}, "comum"),
    ("bagre", "Bagre", "deep", 2, "bambu", (30, 60), 24, {"rio": (0, 35), "barco": (0, 30)}, "comum"),
    ("mandi", "Mandi", "nibble", 2, "bambu", (15, 30), 22, {"rio": (0, 25)}, "comum"),
    ("traira", "Traíra", "strike", 3, "ferro", (30, 60), 40, {"rio": (3, 12), "lagoa": (15, 25)}, "incomum"),
    ("dourado", "Dourado", "jump", 4, "ferro", (50, 100), 50, {"rio": (2, 0), "corredeira": (8, 3), "barco": (8, 5)},
     "raro"),
    ("pacu", "Pacu", "heavy", 3, "aco", (30, 60), 260, {"lagoa": (6, 6)}, "raro"),
    ("tucunare", "Tucunaré", "strike", 4, "aco", (30, 70), 380, {"lagoa": (5, 2)}, "raro"),
    ("pintado", "Pintado", "heavy", 4, "aco", (80, 150), 650, {"barco": (8, 12)}, "raro"),
    ("arraia", "Arraia", "vanish", 5, "aco", (50, 100), 1100, {"barco": (3, 5)}, "muito raro"),
    ("pirarucu", "Pirarucu", "heavy", 5, "temperado", (150, 300), 9000, {"barco": (2, 2)}, "lendário"),
]
# A better rod draws big fish (80 cm or more) more often: "peixe grande" of PR 7's rod tiers.
BIG_FISH_CM = 80
BIG_FISH_FACTOR = {"bambu": 1.0, "ferro": 1.0, "aco": 1.0, "temperado": 2.0}

# Pesca XP: per energy as in levels.md (0.35) plus a bonus per catch by difficulty, so hard fish train the craft.
PESCA_XP_PER_ENERGY = 0.35
CATCH_BONUS_BY_STARS = {1: 0.0, 2: 0.1, 3: 0.3, 4: 0.5, 5: 0.8}
# levels.md's economy_sim --check still passes with pesca at 0.50 XP per energy (rio non-stop: pesca 10 on day 10,
# its floor), so the average with catch bonuses must stay at or under it.
PESCA_XP_MAX = 0.50
FIRST_CATCH_BONUS = 10      # pesca XP the first time a species is caught (fisher's album)
# Bait (design 8: bait comes from the farm): multiplies weights of the fish it attracts.
BAITS = [  # (id, name, source, {fish: factor})
    ("minhoca", "Minhoca", "found when tilling", {}),
    ("massa", "Massa de fubá", "fubá from the monjolo", {"tilapia": 1.5, "piau": 1.5, "pacu": 1.5}),
    ("fruta", "Isca de fruta", "any fruit", {"pacu": 3.0, "piau": 1.5}),
    ("isca-boa", "Isca boa", "fair, 40 réis x rod tier", {"traira": 1.5, "dourado": 1.5, "tucunare": 1.5,
                                                          "pintado": 1.5, "arraia": 1.5, "pirarucu": 1.5}),
]


def rarity(f):
    return f[8]


def pool(spot, rod, night=False):
    """Fish that bite at a spot with a rod, as (fish, share)."""
    rank = ROD_RANK[rod]
    ws = [(f, f[7][spot][1 if night else 0] * (BIG_FISH_FACTOR[rod] if f[5][1] >= BIG_FISH_CM else 1))
          for f in FISH if spot in f[7] and ROD_RANK[f[4]] <= rank]
    total = sum(w for _, w in ws)
    return [(f, w / total) for f, w in ws if w]


def reis_per_energy(spot, rod, night=False):
    return sum(share * f[6] for f, share in pool(spot, rod, night)) * CATCH_RATE / CAST_ENERGY


def xp_per_energy(spot, rod, night=False):
    bonus = sum(share * CATCH_BONUS_BY_STARS[f[3]] for f, share in pool(spot, rod, night)) * CATCH_RATE
    return PESCA_XP_PER_ENERGY + bonus / CAST_ENERGY


def best_spot(rod):
    return max(((s[0], n) for s in SPOTS for n in (False, True) if pool(s[0], rod, n)),
               key=lambda sn: reis_per_energy(sn[0], rod, sn[1]))


def tables():
    print("| Peixe | Raridade | Onde (dia / noite) | Briga | Dificuldade | Vara mínima | Tamanho | Preço ★ | Pesca XP extra |")
    print("|---|---|---|---|---|---|---|---|---|")
    for f in FISH:
        where = ", ".join(f"{s} {d}/{n}" for s, (d, n) in f[7].items())
        print(f"| {f[1]} | {rarity(f)} | {where} | {f[2]} | {'★' * f[3]} | {f[4]} | {f[5][0]}–{f[5][1]} cm "
              f"| {f[6]} | +{CATCH_BONUS_BY_STARS[f[3]]:g} |")
    print()
    print("| Vara | Nível | Melhor lugar | Réis por energia | % da lavoura no nível | Pesca XP por energia |")
    print("|---|---|---|---|---|---|")
    for rid, name, lvl, _ in RODS:
        spot, night = best_spot(rid)
        r = reis_per_energy(spot, rid, night)
        print(f"| {name} | {lvl} | {spot}{' (noite)' if night else ''} | {r:.1f} | "
              f"{100 * r / FARM_REIS_PER_ENERGY[lvl]:.0f} % | {xp_per_energy(spot, rid, night):.2f} |")
    print()
    spot_matrix()


def spot_matrix():
    print("| Lugar (pesca) | " + " | ".join(f"{r[1]} (Nível {r[2]})" for r in RODS) + " |")
    print("|---|" + "---|" * len(RODS))
    for sid, name, lvl, _ in SPOTS:
        cells = []
        for rid, *_ in RODS:
            d, n = reis_per_energy(sid, rid), reis_per_energy(sid, rid, True)
            cells.append(f"{d:.0f} / {n:.0f}")
        print(f"| {name} ({lvl}) | " + " | ".join(cells) + " |")
    print("| Lavoura no Nível da vara | " + " | ".join(str(FARM_REIS_PER_ENERGY[r[2]]) for r in RODS) + " |")


def check():
    errors = []
    prev = 0
    for rid, name, lvl, _ in RODS:
        spot, night = best_spot(rid)
        r = reis_per_energy(spot, rid, night)
        share = r / FARM_REIS_PER_ENERGY[lvl]
        if lvl > 1 and not 0.15 <= share <= 0.35:
            errors.append(f"{name}: best spot pays {share:.0%} of farming (want 15-35 %)")
        if r <= prev: errors.append(f"{name}: does not raise the best spot's value")
        prev = r
        xp = xp_per_energy(spot, rid, night)
        if xp > PESCA_XP_MAX:
            errors.append(f"{name}: pesca XP {xp:.2f}/energy is over {PESCA_XP_MAX} (re-run levels.md's sim)")
    for f in FISH:
        harder = [g for g in FISH if g[3] > f[3] and ROD_RANK[g[4]] >= ROD_RANK[f[4]]]
        if any(g[6] <= f[6] for g in harder): errors.append(f"{f[1]}: a harder fish pays less or the same")
    for e in errors: print("FAIL", e)
    print("ok" if not errors else f"{len(errors)} failure(s)")
    return not errors


if __name__ == "__main__":
    if "--check" in sys.argv: sys.exit(0 if check() else 1)
    tables()
