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
const Multiplayer = preload("res://scripts/core/MultiplayerMatchManager.gd")
const ClanSystem = preload("res://scripts/core/ClanAndLeaderboardSystem.gd")
const SeasonEvents = preload("res://scripts/core/SeasonEventManager.gd")
const StorePlatform = preload("res://scripts/store/StorePlatformManager.gd")
const NativeBilling = preload("res://scripts/store/NativeBillingAdapter.gd")
const BillingFacade = preload("res://scripts/store/BillingAdapter.gd")
const RemoteOperator = preload("res://scripts/player/RemoteCombatant.gd")
const RemoteGrenade = preload("res://scripts/weapons/RemoteGrenadeReplica.gd")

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
    var mode_rules := Match.new()
    mode_rules.mode = "free_for_all"
    mode_rules.record_player_elimination("alpha", "blue")
    mode_rules.record_player_elimination("bravo", "red")
    mode_rules.record_player_elimination("alpha", "blue")
    assert(int(mode_rules.player_scores.get("alpha", 0)) == 2, "FFA must track each player independently")
    assert(int(mode_rules.player_scores.get("bravo", 0)) == 1, "FFA opponent score must not be merged into team score")
    mode_rules.mode = "arms_race"
    mode_rules.player_weapon_levels.clear()
    for step in range(3):
        mode_rules.record_player_elimination("alpha", "blue", "rifle")
    assert(int(mode_rules.player_weapon_levels.get("alpha", 0)) == 3, "Arms Race must advance the eliminator's weapon tier")
    mode_rules.mode = "capture"
    mode_rules.set_capture_state("blue", 65.0, false)
    assert(mode_rules.capture_owner == "blue" and is_equal_approx(mode_rules.capture_progress, 65.0), "Capture mode must retain objective ownership and progress")
    mode_rules.mode = "hardcore"
    assert(is_equal_approx(mode_rules.get_damage_multiplier(), 1.65), "Hardcore must expose its distinct damage multiplier")
    mode_rules.mode = "team_deathmatch"
    assert(is_equal_approx(mode_rules.get_damage_multiplier(), 1.0), "Standard modes must keep normal damage")
    mode_rules.free()
    var multiplayer_api := Multiplayer.new()
    assert(multiplayer_api.has_method("create_5v5") and multiplayer_api.has_method("join_5v5") and multiplayer_api.has_method("_validate_hit_with_combat_math"),"5v5 manager must expose room lifecycle and CombatMath validation")
    var clan_api := ClanSystem.new()
    assert(clan_api.has_method("create_clan_cloud") and clan_api.has_method("fetch_top100") and clan_api.has_method("invite_to_squad_cloud") and clan_api.has_method("send_clan_message"),"Cloud clan, leaderboard and social API must load")
    var billing_api := StorePlatform.new()
    assert(billing_api.has_method("purchase") and billing_api.has_method("verify_purchase") and billing_api.has_method("capability_report"),"Platform billing bridge must expose purchase and server verification")
    var native_billing_api := NativeBilling.new()
    assert(native_billing_api.has_method("load_catalog") and native_billing_api.has_method("restore_purchases"),"Native billing adapter must expose product catalog and restore")
    var billing_facade := BillingFacade.new()
    billing_facade.configure_sandbox()
    var sandbox_purchase: Dictionary = billing_facade.purchase("gold_100")
    assert(bool(sandbox_purchase.get("ok",false)) and bool(sandbox_purchase.get("verified",false)) and int(sandbox_purchase.get("gold",0))==100,"Debug billing facade must complete deterministic sandbox purchases")
    assert(SeasonEvents.DAILY.size()>=4 and SeasonEvents.WEEKLY.size()>=4 and SeasonEvents.SEASON_REWARDS.size()>=5,"Season 01 must include daily, weekly and exclusive rewards")
    var remote_operator := RemoteOperator.new()
    assert(remote_operator.has_method("apply_snapshot") and remote_operator.has_method("apply_server_result"),"Remote operator replica must consume server-validated state")
    var remote_grenade := RemoteGrenade.new()
    assert(remote_grenade.has_method("configure_replica") and remote_grenade.has_method("apply_detonation"),"Remote grenade replica must support throw and detonation")
    remote_operator.free()
    remote_grenade.free()
    native_billing_api = null
    billing_facade = null
    billing_api = null
    clan_api = null
    multiplayer_api = null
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
    var rig_animator := rig.get_node_or_null("OperatorRigAnimator")
    assert(rig_animator != null,"Operator must include procedural locomotion animation")
    assert(rig_animator.has_method("trigger_recoil") and rig_animator.has_method("trigger_reload"),"Operator rig must support firing recoil and reload poses")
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
    var authority_file := FileAccess.open("res://supabase/migrations/20261231074942_black_tide_match_authority_hardening.sql",FileAccess.READ)
    assert(authority_file != null,"Match authority hardening migration must ship with the project")
    var authority_sql := authority_file.get_as_text()
    authority_file.close()
    assert(authority_sql.contains("match_not_active_or_already_finished"),"Server must reject premature or duplicate match finalization")
    assert(authority_sql.contains("v_authoritative_winner:=case when v_match.blue_score>v_match.red_score"),"Server must derive the winner from committed match scores")
    assert(not authority_sql.contains("winner=coalesce(p_event->>'winner'"),"Client payload must never choose the ranked match winner")
    assert(authority_sql.contains("attacker_identity_mismatch"),"Server must bind the claimed player identity to the attacker record")
    assert(authority_sql.contains("match_not_waiting"),"Server must reject duplicate or invalid match starts")
    print("BLACK TIDE BALANCE TESTS PASSED")
    quit(0)
