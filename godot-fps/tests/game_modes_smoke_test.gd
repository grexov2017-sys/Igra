extends SceneTree

const MatchScript = preload("res://scripts/core/GameManager.gd")

func _initialize() -> void:
    call_deferred("_run")

func _run() -> void:
    if not _test_team_deathmatch():
        quit(1)
        return
    if not _test_free_for_all():
        quit(1)
        return
    if not _test_arms_race():
        quit(1)
        return
    if not _test_sniper_duel():
        quit(1)
        return
    if not _test_capture():
        quit(1)
        return
    if not _test_hardcore_and_training():
        quit(1)
        return
    if not _test_demolition_action_state():
        quit(1)
        return
    if not _test_knife_fight_rules():
        quit(1)
        return
    if not _test_shlyuz_extraction_inventory():
        quit(1)
        return
    print("BLACK TIDE GAME MODE RULES TESTS PASSED")
    quit(0)

func _new_match(mode_id: String) -> BlackTideMatch:
    var manager: BlackTideMatch = MatchScript.new()
    root.add_child(manager)
    manager.start_match(mode_id, "harbor")
    if is_instance_valid(manager.clock):
        manager.clock.stop()
    return manager

func _test_team_deathmatch() -> bool:
    var manager := _new_match("team_deathmatch")
    for index in range(49):
        manager.record_player_elimination("blue_" + str(index), "blue", "rifle")
    if manager.team_a != 49 or manager.match_resolved:
        push_error("TDM score did not advance to 49")
        return false
    manager.record_player_elimination("blue_49", "blue", "rifle")
    if manager.team_a != 50 or not manager.match_resolved:
        push_error("TDM did not resolve at the score limit")
        return false
    manager.free()
    return true

func _test_free_for_all() -> bool:
    var manager := _new_match("free_for_all")
    manager.record_player_elimination("player_b", "blue")
    manager.record_player_elimination("player_a", "red")
    var standings := manager.get_player_standings()
    if standings.size() != 2 or str(standings[0].player_id) != "player_a":
        push_error("FFA standings are not deterministically sorted")
        return false
    if manager._winner_from_individual_scores({"player_a": 4, "player_b": 4}) != "draw":
        push_error("FFA tied score did not produce a draw")
        return false
    var resolved_winners: Array[String] = []
    manager.match_finished.connect(func(winner: String, _rounds_a: int, _rounds_b: int): resolved_winners.append(winner))
    for index in range(29):
        manager.record_player_elimination("player_a", "blue")
    if int(manager.player_scores.get("player_a", 0)) != 30:
        push_error("FFA personal score did not reach exactly 30 eliminations")
        return false
    if not manager.match_resolved or resolved_winners.size() != 1 or resolved_winners[0] != "player_a":
        push_error("FFA did not resolve with the leading player at 30 personal eliminations")
        return false
    manager.free()
    return true

func _test_arms_race() -> bool:
    var manager := _new_match("arms_race")
    for index in range(11):
        manager.record_player_elimination("runner", "blue", "rifle")
    if int(manager.player_weapon_levels.get("runner", 0)) != 11:
        push_error("Arms Race did not advance through the first eleven weapons")
        return false
    manager.record_player_elimination("runner", "blue", "rifle")
    if int(manager.player_weapon_levels.get("runner", 0)) != 11:
        push_error("Arms Race accepted a non-melee final elimination")
        return false
    manager.record_player_elimination("runner", "blue", "blade")
    if not manager.match_resolved:
        push_error("Arms Race did not finish with the final melee elimination")
        return false
    manager.free()
    return true

func _test_sniper_duel() -> bool:
    var manager := _new_match("sniper_duel")
    manager.record_player_elimination("sniper", "blue", "rifle")
    if manager.team_a != 0:
        push_error("Sniper Duel accepted a non-sniper elimination")
        return false
    for index in range(25):
        manager.record_player_elimination("sniper", "blue", "sniper")
    if not manager.match_resolved or manager.team_a != 25:
        push_error("Sniper Duel did not resolve at 25 valid eliminations")
        return false
    manager.free()
    return true

func _test_capture() -> bool:
    var manager := _new_match("capture")
    manager.set_capture_state("blue", 72.0, false)
    manager._tick_capture()
    if manager.team_a != 1:
        push_error("Capture did not award score to the uncontested owner")
        return false
    manager.set_capture_state("red", 40.0, true)
    manager._tick_capture()
    if manager.team_b != 0:
        push_error("Capture awarded score while the objective was contested")
        return false
    manager.set_capture_state("red", 100.0, false)
    manager._tick_capture()
    if manager.team_b != 1:
        push_error("Capture did not award score after red secured the objective")
        return false
    manager.free()
    return true

func _test_hardcore_and_training() -> bool:
    var hardcore := _new_match("hardcore")
    if not is_equal_approx(hardcore.get_damage_multiplier(), 1.65):
        push_error("Hardcore damage multiplier is incorrect")
        return false
    hardcore.free()
    var training := _new_match("training")
    training.record_player_elimination("target", "blue", "rifle")
    if training.match_resolved or training.team_a != 0:
        push_error("Training target elimination affected match score")
        return false
    training.free()
    return true

func _test_knife_fight_rules() -> bool:
    var manager := _new_match("knife_fight")
    if manager.can_use_firearms() or manager.can_use_grenades():
        push_error("Knife Fight did not disable firearms and grenades")
        return false
    if not is_equal_approx(manager.get_movement_multiplier(), 1.12):
        push_error("Knife Fight speed multiplier is not +12 percent")
        return false
    var respawn_requests: Array[String] = []
    manager.instant_respawn_requested.connect(func(player_id: String): respawn_requests.append(player_id))
    manager.record_player_elimination("fighter", "blue", "rifle")
    if manager.team_a != 0:
        push_error("Knife Fight accepted a firearm elimination")
        return false
    manager.record_player_elimination("fighter", "blue", "blade")
    if manager.team_a != 1 or respawn_requests.size() != 1 or respawn_requests[0] != "fighter":
        push_error("Knife Fight did not score a melee elimination and request instant respawn")
        return false
    manager.free()
    return true

func _test_shlyuz_extraction_inventory() -> bool:
    var manager := _new_match("shlyuz_extraction")
    manager.add_extraction_loot("local_player", 175, "RaidLoot_01")
    var inventory := manager.get_extraction_inventory("local_player")
    if int(inventory.credits) != 175 or (inventory.items as Array).size() != 1:
        push_error("Extraction loot was not added to the player's carried inventory")
        return false
    var dropped := manager.drop_extraction_loot("local_player", Vector3.ZERO)
    if int(dropped.credits) != 175 or int(manager.get_extraction_inventory("local_player").credits) != 0:
        push_error("Player death did not clear carried extraction loot")
        return false
    manager.free()
    return true

func _test_demolition_action_state() -> bool:
    var manager := _new_match("demolition")
    var plant_result := manager.interact_bomb()
    if plant_result.is_empty() or manager.action_kind != "plant":
        push_error("Demolition did not begin a plant action")
        return false
    manager._process(4.1)
    if manager.bomb_state != "planted" or manager.bomb_seconds != 35.0:
        push_error("Demolition plant action did not arm the bomb")
        return false
    var defuse_result := manager.interact_bomb()
    if defuse_result.is_empty() or manager.action_kind != "defuse":
        push_error("Demolition did not begin a defuse action")
        return false
    manager._process(6.1)
    if manager.bomb_state != "round_over" or manager.rounds_a != 1:
        push_error("Demolition defuse action did not win the round")
        return false
    manager.free()
    return true
