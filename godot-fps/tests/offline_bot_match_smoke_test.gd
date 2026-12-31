extends SceneTree

const MatchScript = preload("res://scripts/core/GameManager.gd")
const BotScript = preload("res://scripts/ai/BotAI.gd")

func _initialize() -> void:
    call_deferred("_run")

func _run() -> void:
    var bot_probe: Node = BotScript.new()
    if not bot_probe.has_signal("eliminated"):
        push_error("Offline bot must expose its elimination signal")
        bot_probe.free()
        quit(1)
        return
    bot_probe.free()
    var main_source := FileAccess.get_file_as_string("res://scripts/main.gd")
    if not main_source.contains('bot.connect("eliminated", Callable(self, "_on_offline_bot_eliminated"))'):
        push_error("Offline bot elimination signal is not connected")
        quit(1)
        return
    if not main_source.contains('if mode_id != "training":'):
        push_error("Training mode must not spawn combat bots")
        quit(1)
        return
    if not main_source.contains('match_manager.call("record_player_elimination", "local_player", "blue", weapon_class)'):
        push_error("Offline bot eliminations must advance the local player score")
        quit(1)
        return
    if not main_source.contains('if mode_id == "demolition":'):
        push_error("Bomb sites must only spawn in Demolition")
        quit(1)
        return
    if not main_source.contains('bool(multiplayer_client.get("connected")) and bool(multiplayer_client.get("joined"))'):
        push_error("Disconnected multiplayer sessions must use local respawn")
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
    arms.record_player_elimination("local_player", "blue", "rifle")
    if int(arms.player_weapon_levels.get("local_player", 0)) != 1:
        push_error("Offline bot Arms Race progression was not tracked")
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

    print("BLACK TIDE OFFLINE BOT MATCH TESTS PASSED")
    quit(0)
