extends RefCounted
class_name BlackTideEconomyBalance

const CASE_DROP_RATES: Dictionary = {
    "common": 55.00,
    "rare": 27.50,
    "epic": 12.00,
    "legendary": 4.50,
    "mythic": 1.00
}
static func xp_next(level: int) -> int:
    var safe_level: int = maxi(1, level)
    return roundi(1000.0 * pow(float(safe_level), 1.35))
static func credits_for_match(kills: int, assists: int, headshots: int, won: bool, league_multiplier: float) -> int:
    var win_bonus: int = 150 if won else 0
    var base: int = maxi(0, kills) * 35 + maxi(0, assists) * 15 + maxi(0, headshots) * 20 + win_bonus
    return roundi(float(base) * maxf(0.0, league_multiplier))
static func case_drop_rates_valid() -> bool:
    var total: float = 0.0
    for value in CASE_DROP_RATES.values():
        total += float(value)
    return is_equal_approx(snappedf(total, 0.01), 100.00)
static func level_from_xp(total_xp: int) -> int:
    var remaining: int = maxi(0,total_xp)
    var level: int = 1
    while remaining >= xp_next(level) and level < 500:
        remaining -= xp_next(level)
        level += 1
    return level
static func roll_case(rng: RandomNumberGenerator) -> String:
    var roll: float = rng.randf_range(0.0, 100.0)
    if roll < 55.00: return "common"
    if roll < 82.50: return "rare"
    if roll < 94.50: return "epic"
    if roll < 99.00: return "legendary"
    return "mythic"
