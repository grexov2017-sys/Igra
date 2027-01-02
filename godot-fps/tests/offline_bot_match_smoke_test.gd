extends SceneTree

const MatchScript = preload("res://scripts/core/GameManager.gd")

func _initialize() -> void:
    call_deferred("_run")

func _run() -> void:
    var main_source := FileAccess.get_file_as_string("res://scripts/main.gd")
    if not main_source.contains('player.weapon.kill_confirmed.connect(func(_target, hitbox: String):') or not main_source.contains('get_node("GameManager").record_player_elimination("local_player","blue"'):
        push_error("Offline weapon kills must advance the local player's match score")
        quit(1)
        return
    if not main_source.contains('if mode_id != "training":'):
        push_error("Training mode must not spawn combat bots")
        quit(1)
        return
    if not main_source.contains('bot.eliminated.connect(_on_bot_eliminated)') or not main_source.contains('func _respawn_bot_after_delay(bot_name: String, respawn_position: Vector3) -> void:') or not main_source.contains('var bot_respawn_delay := 0.05 if is_instance_valid(match_rules) and str(match_rules.get("mode")) == "knife_fight" else 5.0') or not main_source.contains('await get_tree().create_timer(bot_respawn_delay).timeout'):
        push_error("Offline combat bots must respawn after elimination during an active match")
        quit(1)
        return
    if not main_source.contains('get_node("GameManager").record_player_elimination("local_player","blue",str(player.weapon.get("weapon_type")),hitbox == "head")'):
        push_error("Offline bot kills must be scored through the weapon kill confirmation path")
        quit(1)
        return
    if not main_source.contains('if mode_id == "demolition":'):
        push_error("Bomb sites must only spawn in Demolition")
        quit(1)
        return
    var bot_source := FileAccess.get_file_as_string("res://scripts/ai/BotAI.gd")
    var match_source := FileAccess.get_file_as_string("res://scripts/core/GameManager.gd")
    if not bot_source.contains('func _process_demolition_objective(delta: float) -> bool:') or not bot_source.contains('match_manager.call("begin_bot_plant", site)') or not match_source.contains('func begin_bot_plant(site: String) -> bool:'):
        push_error("Offline Demolition bots must navigate to a site and start a validated plant action")
        quit(1)
        return
    if not bot_source.contains('var bomb_state := str(match_manager.get("bomb_state"))') or not bot_source.contains('if bomb_state == "idle" and bot_role == "attacker":') or not bot_source.contains('elif bomb_state == "planted" and bot_role == "defender":') or not bot_source.contains('_shoot()') or not match_source.contains('_finish_round(completed_team)'):
        push_error("Offline Demolition bots must plant and then defend the planted bomb")
        quit(1)
        return
    if not bot_source.contains('func _process_capture_objective(delta: float) -> bool:') or not bot_source.contains('var point_position := Vector3(0, 0, -12)'):
        push_error("Offline Capture bots must contest and hold the control zone")
        quit(1)
        return
    if not bot_source.contains("func _choose_cover_or_flank() -> void:") or not bot_source.contains("PhysicsRayQueryParameters3D.create(") or not bot_source.contains("deg_to_rad(rng.randf_range(45.0, 90.0))"):
        push_error("Bot tactical cover raycasts and 45-90 degree flank selection are missing")
        quit(1)
        return
    if not bot_source.contains("func _process_extraction_objective(delta: float) -> bool:"):
        push_error("Extraction bots must navigate loot and evacuation zone")
        quit(1)
        return
    var online_bot_guard := 'is_instance_valid(network_manager) and bool(network_manager.get("connected")) and bool(network_manager.get("joined")) and not str(network_manager.get("match_uuid")).is_empty()'
    if bot_source.split(online_bot_guard).size() - 1 < 2:
        push_error("Offline bot objectives must not override authoritative online match state")
        quit(1)
        return
    if not main_source.contains('round_finished.connect(_on_demolition_round_finished)') or not main_source.contains('func _on_demolition_round_finished(_winner: String, _rounds_a: int, _rounds_b: int) -> void:'):
        push_error("Offline Demolition must restore eliminated bots between rounds")
        quit(1)
        return
    if not main_source.contains('elif mode_id == "capture":') or not main_source.contains('capture_timer.timeout.connect(_update_offline_capture_state)') or not main_source.contains('match_manager.call("set_capture_state", owner'):
        push_error("Offline Capture must have a live control point and update ownership from nearby combatants")
        quit(1)
        return
    var connected_session_guard := 'bool(multiplayer_client.get("connected")) and bool(multiplayer_client.get("joined"))'
    if main_source.split(connected_session_guard).size() - 1 < 2:
        push_error("Both offline scoring and respawn must reject disconnected multiplayer sessions")
        quit(1)
        return

    var tdm: BlackTideMatch = MatchScript.new()
    root.add_child(tdm)
    tdm.start_match("team_deathmatch", "harbor")
    tdm.clock.stop()
    tdm.record_player_elimination("local_player", "blue", "rifle")
    if tdm.team_a != 1:
        push_error("Offline bot elimination did not advance the local team score")
        quit(1)
        return
    tdm.queue_free()

    var ffa: BlackTideMatch = MatchScript.new()
    root.add_child(ffa)
    ffa.start_match("free_for_all", "harbor")
    ffa.clock.stop()
    ffa.record_player_elimination("local_player", "blue", "rifle")
    if int(ffa.player_scores.get("local_player", 0)) != 1:
        push_error("Offline bot FFA score was not tracked individually")
        quit(1)
        return
    ffa.queue_free()

    var arms: BlackTideMatch = MatchScript.new()
    root.add_child(arms)
    arms.start_match("arms_race", "harbor")
    arms.clock.stop()
    for index in range(11):
        arms.record_player_elimination("local_player", "blue", "rifle")
    if int(arms.player_weapon_levels.get("local_player", 0)) != 11:
        push_error("Offline bot Arms Race did not unlock the final blade")
        quit(1)
        return
    arms.record_player_elimination("local_player", "blue", "blade")
    if not arms.match_resolved:
        push_error("Offline bot Arms Race did not finish with the final blade kill")
        quit(1)
        return
    arms.queue_free()

    var sniper: BlackTideMatch = MatchScript.new()
    root.add_child(sniper)
    sniper.start_match("sniper_duel", "harbor")
    sniper.clock.stop()
    sniper.record_player_elimination("local_player", "blue", "sniper")
    if sniper.team_a != 1:
        push_error("Offline bot Sniper Duel elimination was not tracked")
        quit(1)
        return
    sniper.queue_free()

    var demolition: BlackTideMatch = MatchScript.new()
    root.add_child(demolition)
    demolition.start_match("demolition", "harbor")
    demolition.clock.stop()
    if not demolition.begin_bot_plant("B") or demolition.bomb_site != "B" or demolition.action_kind != "plant" or demolition.action_seconds <= 0.0:
        push_error("Offline Demolition bot plant action did not start")
        quit(1)
        return
    if demolition.begin_bot_plant("A"):
        push_error("Offline Demolition must not start a second plant action while one is active")
        quit(1)
        return
    demolition.queue_free()

    var defuse_match: BlackTideMatch = MatchScript.new()
    root.add_child(defuse_match)
    defuse_match.start_match("demolition", "harbor")
    defuse_match.clock.stop()
    defuse_match.bomb_state = "planted"
    if defuse_match.interact_bomb() != "Обезвреживание..." or defuse_match.action_kind != "defuse" or defuse_match.action_team != "blue":
        push_error("Offline Demolition bomb defuse must remain a defending-player action")
        quit(1)
        return
    defuse_match.queue_free()

    print("BLACK TIDE OFFLINE BOT MATCH TESTS PASSED")
    quit(0)
