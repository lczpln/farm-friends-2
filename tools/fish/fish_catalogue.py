"""Fish of farm-friends-2: species, spots, rods, quality, baits, prices and XP (docs/design/fishing-balance.md).

python3 tools/fish/fish_catalogue.py          prints the tables of the doc
python3 tools/fish/fish_catalogue.py --check  asserts the balance rules below

Rules the numbers follow (decided by Lucas, 2026-12-06):
- Fishing is a side income: with the best rod a player owns, the best spot open at the pesca level a casual player
  has at that rod's Nível pays 15-35 % of what farming pays per energy (farming = newest crop's profit per energy,
  crops-balance.md). Early on (bamboo rod, level 1) it may pay more than the first crops: the river farm's head start.
- Every new rod tier raises the best spot's value per energy (a reason to buy it) through the fish it opens.
- Harder fish escape more often and pay more, so a rare catch feels like a prize.
- Quality is the fish's size: a bigger fish of its species is a better quality. Pesca level, bait and a perfect catch
  push the size up. The rule above counts quality at a casual's pesca level, no bait.
- The public river (Rio da estrada) mixes the fish of the river, the corredeira and the lagoa, so a home spot's
  advantage is that it filters the pool: the public river pays less than the home spot of the same group.
- Bait chooses fish, it does not multiply profit: the bought bait loses money with a weak rod and pays with the best.
"""
import sys
from dataclasses import dataclass, replace

# --- Fixed inputs from the other design docs ---
CAST_ENERGY = 2            # economy_sim.ENERGY["cast"] (PR 8)
# Farming réis per energy of the newest crop at a level: profit / (plant 2 + waterings), crops-balance.md section 3.
FARM_REIS_PER_ENERGY = {1: 3, 8: 28, 18: 307, 30: 1370}
# Casual player's income per day at a Nível ("DAY", economy-balance.md; items_catalogue.day interpolation).
CASUAL_DAY = {1: 200, 8: 2_700, 18: 30_000, 30: 120_000}
# Pesca level a casual player has when reaching a Nível (economy_sim.py run, mata casual: the slowest fisher that
# still fishes; a rio farm is 1-2 levels ahead).
PESCA_AT_NIVEL = {1: 1, 8: 2, 18: 5, 30: 8}

# --- Landing: share of bites a fair player (40+, Normal) lands, by the fish's difficulty stars ---
LAND_RATE_BY_STARS = {1: 0.95, 2: 0.90, 3: 0.80, 4: 0.65, 5: 0.50}
PERFECT_SHARE = 0.3        # share of landed fish a fair player lands without the fish leaving the ring


@dataclass(frozen=True)
class Rod:
    id: str
    name: str
    nivel: int             # farm level that sells it (bamboo: the starting rod, free)
    ring: float            # ring width factor: divides the escapes


RODS = [
    Rod("bambu", "Vara de bambu", 1, 1.00),
    Rod("ferro", "Vara de ferro", 8, 1.15),
    Rod("aco", "Vara de aço", 18, 1.30),
    Rod("temperado", "Vara de aço temperado", 30, 1.45),
]
ROD = {r.id: r for r in RODS}
ROD_RANK = {r.id: i for i, r in enumerate(RODS)}


@dataclass(frozen=True)
class Spot:
    id: str
    name: str
    pesca: int             # pesca craft level that opens it
    where: str


SPOTS = [
    Spot("rio", "Rio do quintal", 1, "rio farms only, from day 1"),
    Spot("estrada", "Rio da estrada", 1, "public, on the map outside the farm; everyone after the bridge repair"),
    Spot("corredeira", "Corredeira", 3, "serra farms' own land"),
    Spot("lagoa", "Lagoa", 5, "mata farms' own land"),
    Spot("barco", "Barco do Seu Zeca", 7, "village dock, everyone; group boat 2-4 players; Seu Zeca's letter"),
]
SPOT = {s.id: s for s in SPOTS}
# Fish of a home spot's group bite at the public river from that spot's pesca level (corredeira 3, lagoa 5).
PUBLIC_SPOT = "estrada"


@dataclass(frozen=True)
class Fish:
    id: str
    name: str
    kind: str              # minigame fight: calm, deep, jump, vanish, heavy (prototype), nibble, strike (new)
    stars: int             # difficulty 1-5
    rod: str               # weakest rod that can land it
    size_cm: tuple         # (min, max): quality follows where the fish falls in it
    price: int             # réis at quality Comum
    spots: dict            # {spot: (weight by day, weight by night)}
    rarity: str            # as the player sees it
    public_pesca: int = 1  # pesca level from which it bites at the public river


FISH = [
    Fish("lambari", "Lambari", "calm", 1, "bambu", (8, 15), 6, {"rio": (40, 10), "estrada": (40, 15),
         "corredeira": (30, 20)}, "comum"),
    Fish("tilapia", "Tilápia", "calm", 1, "bambu", (20, 35), 11, {"rio": (30, 10), "estrada": (30, 10),
         "lagoa": (30, 15)}, "comum"),
    Fish("cara", "Cará", "nibble", 1, "bambu", (10, 20), 10, {"rio": (10, 5), "estrada": (10, 5), "lagoa": (30, 20)},
         "comum"),
    Fish("piau", "Piau", "nibble", 2, "bambu", (20, 40), 14, {"rio": (20, 15), "estrada": (20, 15),
         "corredeira": (15, 10), "barco": (25, 15)}, "comum"),
    Fish("cascudo", "Cascudo", "deep", 2, "bambu", (15, 30), 16, {"estrada": (10, 10), "corredeira": (35, 35)},
         "comum", public_pesca=3),
    Fish("bagre", "Bagre", "deep", 2, "bambu", (30, 60), 18, {"rio": (0, 35), "estrada": (0, 30), "barco": (0, 30)},
         "comum"),
    Fish("mandi", "Mandi", "nibble", 2, "bambu", (15, 30), 17, {"rio": (0, 25), "estrada": (0, 20)}, "comum"),
    Fish("traira", "Traíra", "strike", 3, "ferro", (30, 60), 65, {"rio": (2, 3), "estrada": (2, 3),
         "lagoa": (12, 20)}, "incomum"),
    Fish("dourado", "Dourado", "jump", 4, "ferro", (50, 100), 175, {"rio": (1, 0), "estrada": (1, 0.5),
         "corredeira": (3, 1), "barco": (4, 2)}, "raro", public_pesca=3),
    Fish("pacu", "Pacu", "heavy", 3, "aco", (30, 60), 1200, {"estrada": (3.8, 3.8), "lagoa": (5.5, 5.5)}, "raro",
         public_pesca=5),
    Fish("tucunare", "Tucunaré", "strike", 4, "aco", (30, 70), 2000, {"estrada": (2.2, 0.8), "lagoa": (3.5, 1.5)}, "raro",
         public_pesca=5),
    Fish("pintado", "Pintado", "heavy", 4, "aco", (80, 150), 2000, {"barco": (3, 4)}, "raro"),
    Fish("arraia", "Arraia", "vanish", 5, "aco", (50, 100), 6200, {"barco": (0.6, 1)}, "muito raro"),
    Fish("pirarucu", "Pirarucu", "heavy", 5, "temperado", (150, 300), 88000, {"barco": (0.08, 0.08)}, "lendário"),
]
# The best rod draws big fish (80 cm or more) more often: "peixe grande" of PR 7's rod tiers.
BIG_FISH_CM = 80
BIG_FISH_FACTOR = {"bambu": 1.0, "ferro": 1.0, "aco": 1.0, "temperado": 2.0}

# --- Quality = size (the old game's 4 qualities and price multipliers, shared/constants/quality.ts) ---
QUALITIES = ["Comum", "Bom", "Ótimo", "Perfeito"]
QUALITY_PRICE = [1.0, 1.25, 1.75, 2.5]
# Size is drawn as u in [0, 1] of the species' range, u = r ** (1 / (1 + bonus)) with r uniform: with no bonus the
# cut points give the crops' base odds 60/25/12/3 %; a bonus pushes sizes up.
QUALITY_CUTS = [0.60, 0.85, 0.97]
SIZE_BONUS_PER_PESCA = 0.03     # the pesca craft's +3 % per level (levels.md) goes to size
PERFECT_CATCH_STEPS = 1         # a perfect catch lands one quality higher (Perfeito stays Perfeito)


@dataclass(frozen=True)
class Bait:
    id: str
    name: str
    source: str
    attracts: dict         # {fish: weight factor}
    size_bonus: float
    price: int = 0         # réis per fish landed (bait is spent only on a landed fish); 0 = made on the farm


BAITS = [
    Bait("minhoca", "Minhoca", "found when tilling; without bait bites only come slower", {}, 0.0),
    Bait("massa", "Massa de fubá", "fubá from the monjolo", {"tilapia": 1.5, "piau": 1.5, "pacu": 1.5}, 0.1),
    Bait("fruta", "Isca de fruta", "any fruit", {"pacu": 1.6, "piau": 1.5}, 0.1),
    Bait("isca-boa", "Isca boa", "Tia Lurdinha's fair", {f.id: 1.5 for f in FISH if f.stars >= 3}, 0.3, price=60),
]
BAIT = {b.id: b for b in BAITS}
NO_BAIT = BAIT["minhoca"]

# --- Piracema (real closed season, 1 Nov - 28 Feb): native migratory fish still bite but go back to the water.
# A released fish gives XP, counts in the album and for records, and cannot be sold. Fish from elsewhere (tilápia,
# tucunaré) can be kept, as under the real law. The start follows the weather sim's first heavy rains of the season.
PIRACEMA_START = (11, 1)        # (month, day), earliest; the first heavy rain after it opens the season
PIRACEMA_END = (2, 28)
PIRACEMA_FISH = {"piau", "dourado", "pacu", "pintado", "cascudo", "mandi"}
EXOTIC_FISH = {"tilapia", "tucunare"}

# --- Records and the weekly contest (Concurso do Seu Zeca) ---
# The album keeps each player's biggest fish of each species; the village board shows the server's record.
# Each Monday a species is drawn among those that bite at the public river (nobody is left out by biome);
# the biggest catch by Sunday wins. Prizes: trophy decoration + title for the top 3, a keepsake for everyone who enters.
CONTEST_TOP = 3


def contest_species():
    return [f for f in FISH if PUBLIC_SPOT in f.spots and sum(f.spots[PUBLIC_SPOT]) > 0]


# --- XP (levels.md) ---
PESCA_XP_PER_ENERGY = 0.35
CATCH_BONUS_BY_STARS = {1: 0.0, 2: 0.1, 3: 0.3, 4: 0.5, 5: 0.8}
# levels.md's economy_sim --check still passes with pesca at 0.50 XP per energy (rio non-stop: pesca 10 on day 10,
# its floor), so the average with catch bonuses must stay at or under it.
PESCA_XP_MAX = 0.50
FIRST_CATCH_BONUS = 10      # pesca XP the first time a species is caught (fisher's album)

# --- Targets the check asserts ---
FARM_SHARE = (0.15, 0.35)       # best open spot vs farming, at the rod's Nível
PUBLIC_SHARE = (0.15, 0.22)     # public river with the vara de aço (lagoa fish open) vs farming at Nível 18
HOME_FILTER = 2                 # a home spot's own prize fish bites at least 2x as often as at the public river


def quality_odds(bonus, perfect_share=PERFECT_SHARE):
    """Odds of each quality for a landed fish: size by bonus, then a perfect catch moves one step up."""
    above = [1 - cut ** (1 + bonus) for cut in QUALITY_CUTS]
    odds = [1 - above[0], above[0] - above[1], above[1] - above[2], above[2]]
    shifted = [0.0] * len(odds)
    for q, p in enumerate(odds):
        shifted[q] += p * (1 - perfect_share)
        shifted[min(q + PERFECT_CATCH_STEPS, len(odds) - 1)] += p * perfect_share
    return shifted


def quality_factor(pesca, bait=NO_BAIT):
    bonus = SIZE_BONUS_PER_PESCA * (pesca - 1) + bait.size_bonus
    return sum(p * m for p, m in zip(quality_odds(bonus), QUALITY_PRICE))


def land_rate(fish, rod):
    """Share of this fish's bites landed with this rod: a wider ring divides the escapes."""
    return 1 - (1 - LAND_RATE_BY_STARS[fish.stars]) / ROD[rod].ring


def bites(fish, spot, rod, night, pesca, bait):
    if spot not in fish.spots or ROD_RANK[fish.rod] > ROD_RANK[rod]:
        return 0
    if spot == PUBLIC_SPOT and pesca < fish.public_pesca:
        return 0
    weight = fish.spots[spot][1 if night else 0] * bait.attracts.get(fish.id, 1)
    return weight * (BIG_FISH_FACTOR[rod] if fish.size_cm[1] >= BIG_FISH_CM else 1)


def pool(spot, rod, night=False, pesca=10, bait=NO_BAIT):
    """Fish that bite at a spot, as (fish, share of bites)."""
    ws = [(f, bites(f, spot, rod, night, pesca, bait)) for f in FISH]
    total = sum(w for _, w in ws)
    return [(f, w / total) for f, w in ws if w] if total else []


def reis_per_energy(spot, rod, night=False, pesca=10, bait=NO_BAIT):
    """Average réis per energy: price x quality x landing, minus the bait spent on each landed fish."""
    q = quality_factor(pesca, bait)
    per_cast = sum(share * land_rate(f, rod) * (f.price * q - bait.price)
                   for f, share in pool(spot, rod, night, pesca, bait))
    return per_cast / CAST_ENERGY


def xp_per_energy(spot, rod, night=False, pesca=10):
    bonus = sum(share * CATCH_BONUS_BY_STARS[f.stars] * land_rate(f, rod) for f, share in pool(spot, rod, night, pesca))
    return PESCA_XP_PER_ENERGY + bonus / CAST_ENERGY


def casts_per_catch(fish, spot, rod, night=False, pesca=10):
    share = dict((f.id, sh) for f, sh in pool(spot, rod, night, pesca)).get(fish.id, 0)
    return 1 / (share * land_rate(fish, rod)) if share else None


def best(spot, rod, pesca, bait=NO_BAIT):
    """Better of day and night at a spot."""
    return max(reis_per_energy(spot, rod, n, pesca, bait) for n in (False, True))


def best_spot(rod, pesca):
    """Best spot open at a pesca level (any farm: it may be a friend's or the public one), with day or night."""
    options = [(s.id, n) for s in SPOTS if s.pesca <= pesca for n in (False, True) if pool(s.id, rod, n, pesca)]
    return max(options, key=lambda sn: reis_per_energy(sn[0], rod, sn[1], pesca))


# --- Tables ---

def species_table():
    print("| Peixe | Raridade | Onde (dia / noite) | Briga | Dificuldade | Vara mínima | Tamanho | Preço Comum | Pesca XP extra |")
    print("|---|---|---|---|---|---|---|---|---|")
    for f in FISH:
        where = ", ".join(f"{s} {d:g}/{n:g}" + (f" (pesca {f.public_pesca})" if s == PUBLIC_SPOT and f.public_pesca > 1
                                                else "") for s, (d, n) in f.spots.items())
        print(f"| {f.name} | {f.rarity} | {where} | {f.kind} | {'★' * f.stars} | {f.rod} | {f.size_cm[0]}–"
              f"{f.size_cm[1]} cm | {f.price} | +{CATCH_BONUS_BY_STARS[f.stars]:g} |")


def quality_table():
    print("| Pesca | Isca | Comum | Bom | Ótimo | Perfeito | Preço médio |")
    print("|---|---|---|---|---|---|---|")
    for pesca in (1, 5, 10):
        for bait in (NO_BAIT, BAIT["massa"], BAIT["isca-boa"]):
            odds = quality_odds(SIZE_BONUS_PER_PESCA * (pesca - 1) + bait.size_bonus)
            print(f"| {pesca} | {bait.name} | " + " | ".join(f"{p:.0%}" for p in odds) +
                  f" | ×{quality_factor(pesca, bait):.2f} |")


def rule_table():
    print("| Vara | Nível | Pesca | Melhor lugar aberto | Réis por energia | % da lavoura no nível | Pesca XP por energia |")
    print("|---|---|---|---|---|---|---|")
    for r in RODS:
        pesca = PESCA_AT_NIVEL[r.nivel]
        spot, night = best_spot(r.id, pesca)
        value = reis_per_energy(spot, r.id, night, pesca)
        print(f"| {r.name} | {r.nivel} | {pesca} | {SPOT[spot].name}{' (noite)' if night else ''} | {value:.1f} | "
              f"{value / FARM_REIS_PER_ENERGY[r.nivel]:.0%} | {xp_per_energy(spot, r.id, night, pesca):.2f} |")


def spot_matrix():
    print("| Lugar (pesca) | " + " | ".join(f"{r.name} (Nível {r.nivel})" for r in RODS) + " |")
    print("|---|" + "---|" * len(RODS))
    for s in SPOTS:
        cells = [f"{reis_per_energy(s.id, r.id, False, PESCA_AT_NIVEL[r.nivel]):.0f} / "
                 f"{reis_per_energy(s.id, r.id, True, PESCA_AT_NIVEL[r.nivel]):.0f}" for r in RODS]
        print(f"| {s.name} ({s.pesca}) | " + " | ".join(cells) + " |")
    print("| Lavoura no Nível da vara | " + " | ".join(str(FARM_REIS_PER_ENERGY[r.nivel]) for r in RODS) + " |")


def home_vs_public():
    print("| Peixe | Pesqueiro de casa: 1 em N lances | Rio da estrada: 1 em N lances |")
    print("|---|---|---|")
    for f in FISH:
        if f.public_pesca == 1 or PUBLIC_SPOT not in f.spots:
            continue
        home = next(s for s in f.spots if s != PUBLIC_SPOT)
        print(f"| {f.name} | {SPOT[home].name}: {casts_per_catch(f, home, f.rod):.0f} | "
              f"{casts_per_catch(f, PUBLIC_SPOT, f.rod):.0f} |")


def bait_table():
    print("| Isca | " + " | ".join(f"{r.name}: melhor lugar" for r in RODS) + " |")
    print("|---|" + "---|" * len(RODS))
    for b in BAITS:
        cells = []
        for r in RODS:
            pesca = PESCA_AT_NIVEL[r.nivel]
            spot, _ = best_spot(r.id, pesca)
            base, with_bait = best(spot, r.id, pesca), best(spot, r.id, pesca, b)
            cells.append(f"{with_bait:.0f} ({with_bait / base - 1:+.0%})")
        print(f"| {b.name}{f' ({b.price} réis)' if b.price else ''} | " + " | ".join(cells) + " |")


def prizes():
    """How rare each prize fish is, and what it is worth in energy of farming at its rod's level."""
    print("| Peixe | Lugar, vara | 1 em N lances | Preço Comum | Energia de lavoura | Dias de renda (DAY) |")
    print("|---|---|---|---|---|---|")
    for f in FISH:
        if f.stars < 3:
            continue
        nivel = ROD[f.rod].nivel
        spot = max((s for s in f.spots if s != PUBLIC_SPOT), key=lambda s: sum(f.spots[s]))
        n = casts_per_catch(f, spot, f.rod) or casts_per_catch(f, spot, f.rod, True)
        print(f"| {f.name} | {spot}, {f.rod} | {n:.0f} | {f.price} | {f.price / FARM_REIS_PER_ENERGY[nivel]:.1f} | "
              f"{f.price / CASUAL_DAY[nivel]:.2f} |")


def seasons_table():
    print("| Peixe | Piracema (1/nov–28/fev) | Concurso da semana |")
    print("|---|---|---|")
    contest = {f.id for f in contest_species()}
    for f in FISH:
        closed = "soltar" if f.id in PIRACEMA_FISH else ("pode levar (de fora)" if f.id in EXOTIC_FISH else "pode levar")
        print(f"| {f.name} | {closed} | {'sim' if f.id in contest else '—'} |")


def tables():
    for table in (species_table, quality_table, spot_matrix, rule_table, home_vs_public, bait_table, prizes,
                  seasons_table):
        table()
        print()


# --- Check ---

def check():
    global FISH  # the piracema check swaps the catalogue for a while
    errors = []
    prev = 0
    for r in RODS:
        pesca = PESCA_AT_NIVEL[r.nivel]
        spot, night = best_spot(r.id, pesca)
        value = reis_per_energy(spot, r.id, night, pesca)
        share = value / FARM_REIS_PER_ENERGY[r.nivel]
        if r.nivel > 1 and not FARM_SHARE[0] <= share <= FARM_SHARE[1]:
            errors.append(f"{r.name}: best open spot pays {share:.0%} of farming (want 15-35 %)")
        if value <= prev:
            errors.append(f"{r.name}: does not raise the best spot's value")
        prev = value
        xp = xp_per_energy(spot, r.id, night, pesca)
        if xp > PESCA_XP_MAX:
            errors.append(f"{r.name}: pesca XP {xp:.2f}/energy is over {PESCA_XP_MAX} (re-run levels.md's sim)")
    # Public river: worth going to, but a home spot of the same group pays more.
    aco = ROD["aco"]
    pesca = PESCA_AT_NIVEL[aco.nivel]
    public = best(PUBLIC_SPOT, aco.id, pesca)
    share = public / FARM_REIS_PER_ENERGY[aco.nivel]
    if not PUBLIC_SHARE[0] <= share <= PUBLIC_SHARE[1]:
        errors.append(f"public river with {aco.name} pays {share:.0%} of farming (want 15-22 %)")
    for r in RODS[ROD_RANK["aco"]:]:
        if best(PUBLIC_SPOT, r.id, 10) >= best("lagoa", r.id, 10):
            errors.append(f"public river pays as much as the lagoa with the {r.name}")
    for f in FISH:
        if f.public_pesca == 1 or PUBLIC_SPOT not in f.spots:
            continue
        home = SPOTS[[s.pesca for s in SPOTS].index(f.public_pesca)].id
        at_home, public = casts_per_catch(f, home, f.rod), casts_per_catch(f, PUBLIC_SPOT, f.rod)
        if at_home * HOME_FILTER > public:
            errors.append(f"{f.name}: bites under {HOME_FILTER}x as often at the {home} as at the public river")
    # Harder pays more.
    for f in FISH:
        harder = [g for g in FISH if g.stars > f.stars and ROD_RANK[g.rod] >= ROD_RANK[f.rod]]
        if any(g.price <= f.price for g in harder):
            errors.append(f"{f.name}: a harder fish pays less or the same")
    # Bought bait loses money with the iron rod and pays with the best rod.
    boa = BAIT["isca-boa"]
    for rod, should_pay in (("ferro", False), ("temperado", True)):
        pesca = PESCA_AT_NIVEL[ROD[rod].nivel]
        spot, _ = best_spot(rod, pesca)
        pays = best(spot, rod, pesca, boa) > best(spot, rod, pesca)
        if pays != should_pay:
            errors.append(f"isca boa {'does not pay' if should_pay else 'pays'} with the {ROD[rod].name}")
    # Farm-made bait never adds more than a third.
    for b in BAITS:
        if b.price:
            continue
        for r in RODS:
            pesca = PESCA_AT_NIVEL[r.nivel]
            spot, _ = best_spot(r.id, pesca)
            if best(spot, r.id, pesca, b) > best(spot, r.id, pesca) * 1.34:
                errors.append(f"{b.name} adds over a third at the best spot with the {r.name}")
    # Piracema and contest sets name real fish; exotic fish are never closed.
    ids = {f.id for f in FISH}
    for name, group in (("piracema", PIRACEMA_FISH), ("exotic", EXOTIC_FISH)):
        if not group <= ids:
            errors.append(f"{name} names unknown fish: {sorted(group - ids)}")
    if PIRACEMA_FISH & EXOTIC_FISH:
        errors.append("a fish from elsewhere is closed in the piracema")
    # In the piracema released fish sell for nothing, yet fishing still pays the rule's floor.
    full = FISH
    FISH = [replace(f, price=0) if f.id in PIRACEMA_FISH else f for f in full]
    for r in RODS[1:]:
        pesca = PESCA_AT_NIVEL[r.nivel]
        spot, night = best_spot(r.id, pesca)
        share = reis_per_energy(spot, r.id, night, pesca) / FARM_REIS_PER_ENERGY[r.nivel]
        if share < FARM_SHARE[0]:
            errors.append(f"piracema: {r.name} pays {share:.0%} of farming (floor 15 %)")
    FISH = full
    if any(f.rarity == "lendário" for f in contest_species()):
        errors.append("the contest can draw a fish only the boat reaches")
    # Quality odds with no bonus are the crops' base odds.
    base = [round(p, 2) for p in quality_odds(0, perfect_share=0)]
    if base != [0.60, 0.25, 0.12, 0.03]:
        errors.append(f"base quality odds {base} are not 60/25/12/3")
    for e in errors:
        print("FAIL", e)
    print("ok" if not errors else f"{len(errors)} failure(s)")
    return not errors


if __name__ == "__main__":
    if "--check" in sys.argv:
        sys.exit(0 if check() else 1)
    tables()
