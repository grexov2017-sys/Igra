extends SceneTree

const Combat = preload("res://scripts/core/CombatMath.gd")
const Economy = preload("res://scripts/core/EconomyBalance.gd")
const MapCatalog = preload("res://scripts/world/MapCatalog.gd")
const Weapons = preload("res://scripts/weapons/WeaponCatalog.gd")
const Mastery = preload("res://scripts/core/MasterySystem.gd")
const Match = preload("res://scripts/core/GameManager.gd")
const MasteryMenu = preload("res://scripts/ui/MasteryMenu.gd")
const MetaScreens = preload("res://scripts/ui/ProfileAndOperationsMenu.gd")
const MeshGen = preload("res://scripts/world/DetailedMeshGenerator.gd")
const RigBuilder = preload("res://scripts/player/CharacterRigBuilder.gd")
const GearCatalog = preload("res://scripts/equipment/GearCatalog.gd")
const GearFactory = preload("res://scripts/equipment/GearMeshFactory.gd")
const OutfitCatalog = preload("res://scripts/equipment/OutfitCatalog.gd")
const ArmorCatalog = preload("res://scripts/equipment/ArmorCatalog.gd")
const GrenadeArsenal = preload("res://scripts/weapons/GrenadeArsenal.gd")
const ItemProgression = preload("res://scripts/equipment/ItemProgression.gd")
const KillstreakSystem = preload("res://scripts/core/KillstreakSystem.gd")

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
    assert(Weapons.all().size()==120,"Weapon catalog must expose 120 catalogue entries")
    assert(Mastery.TABS.size()==5,"Mastery must expose five skill branches")
    assert(Mastery.TABS["АТАКА"].size()==8,"Each mastery branch must contain eight perks")
    assert(Match.MODES.size()==8,"Eight battle modes must be selectable")
    assert(MasteryMenu != null and MetaScreens != null,"Meta UI screens must load")
    assert(GearCatalog.masks().size()==50,"Fifty mask models must be catalogued")
    assert(GearCatalog.gloves().size()==20,"Twenty glove models must be catalogued")
    assert(OutfitCatalog.all().size()==4,"Tactical, seasonal and business outfits must be available")
    assert(ArmorCatalog.all().size()==8,"Eight armor vest variants must be available")
    assert(GrenadeArsenal.TYPES.size()==13,"Thirteen grenade and tactical device types must be available")
    var progression_samples: Array[Dictionary] = []
    for weapon_item in Weapons.all():
        progression_samples.append(ItemProgression.profile(str(weapon_item.id),"weapon",7))
    for mask_item in GearCatalog.masks():
        progression_samples.append(ItemProgression.profile(str(mask_item.id),"mask",7))
    for glove_item in GearCatalog.gloves():
        progression_samples.append(ItemProgression.profile(str(glove_item.id),"glove",7))
    for outfit_item in OutfitCatalog.all():
        progression_samples.append(ItemProgression.profile(str(outfit_item.id),"outfit",7))
    for vest_item in ArmorCatalog.all():
        progression_samples.append(ItemProgression.profile(str(vest_item.id),"vest",7))
    for grenade_name in GrenadeArsenal.TYPES:
        var grenade_id := "grenade_" + str(grenade_name).to_lower().replace(" ","_").replace("-","_")
        progression_samples.append(ItemProgression.profile(grenade_id,"grenade",7))
    for streak_item in KillstreakSystem.DEFINITIONS:
        progression_samples.append(ItemProgression.profile(str(streak_item.id),"killstreak",7))
    assert(progression_samples.size()==225,"Every weapon, mask, glove, vest, outfit, grenade and killstreak must have a seven-level profile")
    for profile in progression_samples:
        var effect: Dictionary = profile.get("effect",{})
        assert(int(profile.get("level",0))==7,"Maximum item level must be seven")
        assert(float(effect.get("damage_total",0.0))>=10.0 and float(effect.get("damage_total",0.0))<=40.0,"Item effect damage must stay within 10-40 HP")
        assert(float(effect.get("duration_sec",0.0))>=3.0 and float(effect.get("duration_sec",0.0))<=12.0,"Item effect duration must stay within 3-12 seconds")
    assert(ItemProgression.upgrade_cost(1)==400,"First upgrade cost must be 400 credits")
    assert(ItemProgression.upgrade_cost(6)==4900,"Final upgrade cost must be 4900 credits")
    assert(not ItemProgression.can_upgrade(7),"Level seven must be the cap")
    var rig: Node3D = RigBuilder.build_operator()
    var skeleton := rig.get_node_or_null("OperatorSkeleton") as Skeleton3D
    assert(skeleton != null and skeleton.get_bone_count() >= 18,"Operator must have an articulated 18-bone Skeleton3D")
    assert(rig.get_node_or_null("OperatorRigAnimator") != null,"Operator must include procedural locomotion animation")
    for outfit in OutfitCatalog.all():
        RigBuilder.apply_costume(skeleton,str(outfit.id))
        assert(str(skeleton.get_meta("equipped_costume",""))==str(outfit.id),"Every outfit must attach to the operator skeleton")
    var mask_model: Node3D = GearFactory.create_mask(GearCatalog.masks()[0])
    var glove_model: Node3D = GearFactory.create_gloves(GearCatalog.gloves()[0])
    assert(mask_model.get_child_count() >= 5,"Mask model must include shell, visor, filters and details")
    assert(glove_model.get_child_count() >= 2,"Glove model must include left and right hand assemblies")
    for category in ["assault","smg","lmg","shotgun","sniper","sidearm","blade"]:
        var entry: Dictionary = {}
        for weapon in Weapons.all():
            if str(weapon.category)==category:
                entry=weapon
                break
        assert(not entry.is_empty(),"Every weapon family must have catalogue entries")
        var weapon_model: Node3D = MeshGen.make_weapon(entry,3)
        assert(str(weapon_model.get_meta("weapon_category",""))==category,"Weapon mesh must match its category")
        weapon_model.free()
    rig.free()
    mask_model.free()
    glove_model.free()
    print("BLACK TIDE BALANCE TESTS PASSED")
    quit(0)
