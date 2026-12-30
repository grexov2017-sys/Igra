extends RefCounted
class_name BlackTideCombatMath

const HITBOX_MULTIPLIERS: Dictionary = {
    "head": 2.25,
    "chest": 1.00,
    "stomach": 0.90,
    "limbs": 0.75
}
const ARMOR_DAMAGE_SHARE: float = 0.65
const HEALTH_DAMAGE_SHARE: float = 0.35

static func distance_falloff(distance_m: float, full_damage_range_m: float, zero_damage_range_m: float) -> float:
    var start_range: float = maxf(0.0, full_damage_range_m)
    var end_range: float = maxf(start_range + 0.01, zero_damage_range_m)
    return clampf(1.0 - maxf(0.0, distance_m - start_range) / (end_range - start_range), 0.0, 1.0)

static func calculate_damage(base_damage: float, hitbox: String, distance_m: float, full_damage_range_m: float, zero_damage_range_m: float, penetration_factor: float, mastery_attack_bonus: float, target_armor_mitigation: float) -> float:
    var hitbox_multiplier: float = float(HITBOX_MULTIPLIERS.get(hitbox.to_lower(), 1.0))
    var falloff: float = distance_falloff(distance_m, full_damage_range_m, zero_damage_range_m)
    var penetration: float = clampf(penetration_factor, 0.0, 2.0)
    var mastery_bonus: float = maxf(-1.0, mastery_attack_bonus)
    var armor_mitigation: float = clampf(target_armor_mitigation, 0.0, 0.95)
    var damage: float = base_damage * hitbox_multiplier * falloff * penetration * (1.0 + mastery_bonus) * (1.0 - armor_mitigation)
    return snappedf(maxf(0.0, damage), 0.01)

static func split_armor_damage(incoming_damage: float, armor_durability: float) -> Dictionary:
    var damage: float = maxf(0.0, incoming_damage)
    var durability: float = maxf(0.0, armor_durability)
    var armor_requested: float = damage * ARMOR_DAMAGE_SHARE
    var armor_absorbed: float = minf(durability, armor_requested)
    var overflow: float = armor_requested - armor_absorbed
    var health_damage: float = damage * HEALTH_DAMAGE_SHARE + overflow
    return {"armor_absorbed": snappedf(armor_absorbed, 0.01), "health_damage": snappedf(health_damage, 0.01), "armor_remaining": snappedf(maxf(0.0, durability - armor_absorbed), 0.01)}
