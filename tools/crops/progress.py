"""Player progress rules shared by the simulations: plots per level and the level curve."""

MAX_LEVEL = 60
LEVEL_SCALE = 4  # multiplies the old game's XP curve (decided ×4, 2026-12-06)


def plots_for(level):
    """Plots grow as the player clears land (design 4); assumed 4 at start, +1 every 2 levels, up to 20."""
    return min(20, 4 + level // 2)


def xp_for_level(level, scale=LEVEL_SCALE):
    """Total XP needed to reach a level: the old game's L^3 + 4L, times the scale."""
    return scale * (level ** 3 + 4 * level)


def level_from_xp(xp, scale=LEVEL_SCALE):
    level = 1
    while level < MAX_LEVEL and xp_for_level(level + 1, scale) <= xp:
        level += 1
    return level
