"""Crop seasons for M2 (docs/design/crop-seasons.md). Pure data + formulas, no I/O.

The season is not a rule: each crop has a temperature range it likes, and each biome has a mean temperature and a
wet or dry character per real calendar month. Growth speed comes from how well the month fits the crop. From M6 the
weather simulation replaces the monthly table with the cell's real weather; the crop ranges stay.
"""

# Month 1 = January. Mean temperature (°C) per biome, Minas-like: serra ~1200 m, campo the hot cerrado side.
BIOME_TEMP = {
    "rio":   (24, 24, 24, 23, 21, 19, 19, 20, 22, 23, 23, 24),
    "mata":  (23, 23, 23, 21, 19, 18, 17, 18, 20, 21, 22, 23),
    "serra": (21, 21, 20, 19, 17, 15, 15, 16, 18, 19, 20, 21),
    "campo": (25, 25, 25, 24, 22, 21, 21, 23, 25, 26, 25, 25),
}
# Wet months (águas) per biome: the forest keeps rain longer, the cerrado starts later.
BIOME_WET = {
    "rio":   {1, 2, 3, 10, 11, 12},
    "mata":  {1, 2, 3, 4, 10, 11, 12},
    "serra": {1, 2, 3, 10, 11, 12},
    "campo": {1, 2, 3, 11, 12},
}
ÁGUAS, SECA = {10, 11, 12, 1, 2, 3}, {4, 5, 6, 7, 8, 9}

# name -> (lo, hi) °C where it grows at full speed, and whether rain hurts it (fungus; a stand-in for M6 pests).
CROP_CLIMATE = {
    "Rabanete": (12, 26, False), "Alface": (12, 21, True), "Feijão": (17, 27, False), "Couve": (12, 25, False),
    "Melancia": (21, 32, False), "Cenoura": (13, 21, True), "Amendoim": (21, 32, False),
    "Girassol": (18, 27, False), "Milho": (20, 30, False), "Abóbora": (20, 30, False),
    "Batata": (13, 20, True), "Tomate": (17, 24, True), "Morango": (13, 20, True),
    "Batata-doce": (21, 32, False), "Mandioca": (15, 32, False), "Cana": (21, 34, False),
    "Café": (15, 22, True),
}
SLOWEST = 0.5          # off-season floor: a crop never grows slower than half speed (nothing stops or dies)
LOSS_PER_DEGREE = 0.125  # speed lost per °C outside the range (4 °C off = the floor)
WET_FACTOR = 0.75      # a rain-hating crop in a wet month (until M6 pests take over)
STAR_CAP_BELOW = 0.75  # speed under this caps the harvest at ★★
STAR_CAP = 2


def speed(crop, biome, month):
    """Growth speed multiplier (SLOWEST..1) for a crop planted in a biome during a real calendar month."""
    lo, hi, hates_rain = CROP_CLIMATE[crop]
    t = BIOME_TEMP[biome][month - 1]
    off = max(lo - t, t - hi, 0)
    fit = 1 - LOSS_PER_DEGREE * off
    if hates_rain and month in BIOME_WET[biome]:
        fit *= WET_FACTOR
    return max(SLOWEST, round(fit, 3))


def max_stars(crop, biome, month):
    return STAR_CAP if speed(crop, biome, month) < STAR_CAP_BELOW else None


def full_speed(biome, months):
    """Crops at full speed in every month of the given set."""
    return [c for c in CROP_CLIMATE if all(speed(c, biome, m) == 1 for m in months)]
