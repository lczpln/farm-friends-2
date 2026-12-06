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
# Share of bites a fair player (40+, Normal difficulty) lands, by the fish's difficulty stars. The flat 0.7 of
# economy_sim.FISH_CATCH_RATE is about the average of a river day. A wider ring (better rod) cuts the escapes.
LAND_RATE_BY_STARS = {1: 0.95, 2: 0.90, 3: 0.80, 4: 0.65, 5: 0.50}
# Pesca level a casual player has when reaching a Nível (economy_sim.py run, mata casual: the slowest fisher that
# still fishes; a rio farm is 1-2 levels ahead). The 15-35 % rule is measured at the best spot open at that level.
PESCA_AT_NIVEL = {1: 1, 8: 2, 18: 5, 30: 8}
# Farming réis per energy of the newest crop at a level: profit / (plant 2 + waterings), crops-balance.md section 3.
FARM_REIS_PER_ENERGY = {1: 3, 8: 28, 18: 307, 30: 1370}
# Casual player's income per day at a Nível ("DAY", economy-balance.md; items_catalogue.day interpolation).
CASUAL_DAY = {1: 200, 8: 2_700, 18: 30_000, 30: 120_000}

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
    ("traira", "Traíra", "strike", 3, "ferro", (30, 60), 80, {"rio": (2, 3), "lagoa": (12, 20)}, "incomum"),
    ("dourado", "Dourado", "jump", 4, "ferro", (50, 100), 220, {"rio": (1, 0), "corredeira": (3, 1), "barco": (4, 2)},
     "raro"),
    ("pacu", "Pacu", "heavy", 3, "aco", (30, 60), 1500, {"lagoa": (4, 4)}, "raro"),
    ("tucunare", "Tucunaré", "strike", 4, "aco", (30, 70), 2500, {"lagoa": (3, 1)}, "raro"),
    ("pintado", "Pintado", "heavy", 4, "aco", (80, 150), 2500, {"barco": (3, 4)}, "raro"),
    ("arraia", "Arraia", "vanish", 5, "aco", (50, 100), 7700, {"barco": (0.6, 1)}, "muito raro"),
    ("pirarucu", "Pirarucu", "heavy", 5, "temperado", (150, 300), 110000, {"barco": (0.08, 0.08)}, "lendário"),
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


RING = {r[0]: r[3] for r in RODS}


def land_rate(fish, rod):
    """Share of this fish's bites landed with this rod: a wider ring divides the escapes."""
    return 1 - (1 - LAND_RATE_BY_STARS[fish[3]]) / RING[rod]


def reis_per_energy(spot, rod, night=False):
    return sum(share * f[6] * land_rate(f, rod) for f, share in pool(spot, rod, night)) / CAST_ENERGY


def xp_per_energy(spot, rod, night=False):
    bonus = sum(share * CATCH_BONUS_BY_STARS[f[3]] * land_rate(f, rod) for f, share in pool(spot, rod, night))
    return PESCA_XP_PER_ENERGY + bonus / CAST_ENERGY


def casts_per_catch(fish, spot, rod, night=False):
    share = dict((f[0], sh) for f, sh in pool(spot, rod, night)).get(fish[0], 0)
    return 1 / (share * land_rate(fish, rod)) if share else None


def best_spot(rod, pesca=10):
    open_spots = [s[0] for s in SPOTS if s[2] <= pesca]
    return max(((s, n) for s in open_spots for n in (False, True) if pool(s, rod, n)),
               key=lambda sn: reis_per_energy(sn[0], rod, sn[1]))


def tables():
    print("| Peixe | Raridade | Onde (dia / noite) | Briga | Dificuldade | Vara mínima | Tamanho | Preço ★ | Pesca XP extra |")
    print("|---|---|---|---|---|---|---|---|---|")
    for f in FISH:
        where = ", ".join(f"{s} {d}/{n}" for s, (d, n) in f[7].items())
        print(f"| {f[1]} | {rarity(f)} | {where} | {f[2]} | {'★' * f[3]} | {f[4]} | {f[5][0]}–{f[5][1]} cm "
              f"| {f[6]} | +{CATCH_BONUS_BY_STARS[f[3]]:g} |")
    print()
    print("| Vara | Nível | Pesca | Melhor lugar aberto | Réis por energia | % da lavoura no nível | Pesca XP por energia |")
    print("|---|---|---|---|---|---|---|")
    for rid, name, lvl, _ in RODS:
        spot, night = best_spot(rid, PESCA_AT_NIVEL[lvl])
        r = reis_per_energy(spot, rid, night)
        print(f"| {name} | {lvl} | {PESCA_AT_NIVEL[lvl]} | {spot}{' (noite)' if night else ''} | {r:.1f} | "
              f"{100 * r / FARM_REIS_PER_ENERGY[lvl]:.0f} % | {xp_per_energy(spot, rid, night):.2f} |")
    print()
    spot_matrix()
    print()
    prizes()


def prizes():
    """How rare each prize fish is, and what it is worth in energy of farming at its rod's level."""
    print("| Peixe | Lugar, vara | 1 em N lances | Preço ★ | Energia de lavoura | Dias de renda (DAY) |")
    print("|---|---|---|---|---|---|")
    for f in FISH:
        if f[3] < 3: continue
        rod = f[4]
        lvl = RODS[ROD_RANK[rod]][2]
        spot = max(f[7], key=lambda s: f[7][s][0] + f[7][s][1])
        n = casts_per_catch(f, spot, rod) or casts_per_catch(f, spot, rod, True)
        print(f"| {f[1]} | {spot}, {rod} | {n:.0f} | {f[6]} | {f[6] / FARM_REIS_PER_ENERGY[lvl]:.1f} | "
              f"{f[6] / CASUAL_DAY[lvl]:.2f} |")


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
        spot, night = best_spot(rid, PESCA_AT_NIVEL[lvl])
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
