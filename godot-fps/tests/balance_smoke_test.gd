extends SceneTree

const Combat = preload("res://scripts/core/CombatMath.gd")
const Economy = preload("res://scripts/core/EconomyBalance.gd")
const MapCatalog = preload("res://scripts/world/MapCatalog.gd")

func _initialize() -> void:
    var head_damage: float = Combat.calculate_damage(100.0,"head",0.0,35.0,150.0,1.0,0.0,0.0)
    assert(is_equal_approx(head_damage,225.0),"Head multiplier must be 2.25")
    var chest_damage: float = Combat.calculate_damage(100.0,"chest",0.0,35.0,150.0,1.0,0.0,0.0)
    assert(is_equal_approx(chest_damage,100.0),"Chest multiplier must be 1.00")
    var limb_damage: float = Combat.calculate_damage(100.0,"limbs",0.0,35.0,150.0,1.0,0.0,0.0)
    assert(is_equal_approx(limb_damage,75.0),"Limb multiplier must be 0.75")
    var armor_split: Dictionary = Combat.split_armor_damage(100.0,100.0)
    assert(is_equal_approx(float(armor_split["armor_absorbed"]),65.0),"Armor must absorb 65 percent")
    assert(is_equal_approx(float(armor_split["health_damage"]),35.0),"Health must receive 35 percent")
    assert(Economy.xp_next(1)==1000,"Level 1 XP threshold must be 1000")
    assert(Economy.credits_for_match(2,1,1,true,1.25)==319,"Credit reward formula must round to nearest integer")
    assert(Economy.case_drop_rates_valid(),"Case probabilities must total exactly 100.00 percent")
    assert(MapCatalog.all_maps().size()==21,"The catalog must contain Shlyuz plus 20 authored locations")
    assert(MapCatalog.is_valid_map("citadel"),"The final authored map must be available")
    print("BLACK TIDE BALANCE TESTS PASSED")
    quit(0)
