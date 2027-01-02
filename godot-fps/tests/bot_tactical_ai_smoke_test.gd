extends SceneTree

const BotScript = preload("res://scripts/ai/BotAI.gd")
const MatchScript = preload("res://scripts/core/GameManager.gd")
const GrenadeScript = preload("res://scripts/weapons/GrenadeArsenal.gd")

func _initialize() -> void:
    call_deferred("_run")

func _run() -> void:
    var game_root := Node3D.new()
    game_root.name = "BlackTide"
    root.add_child(game_root)
    current_scene = game_root

    var manager := MatchScript.new()
    manager.name = "GameManager"
    game_root.add_child(manager)
    manager.mode = "demolition"

    var arsenal := GrenadeScript.new()
    arsenal.name = "GrenadeArsenal"
    game_root.add_child(arsenal)

    var player := Node3D.new()
    player.name = "Player"
    player.position = Vector3(0, 0, -14)
    game_root.add_child(player)

    var bot := BotScript.new()
    bot.name = "Bot_Tactical_Test"
    bot.position = Vector3.ZERO
    game_root.add_child(bot)
    await process_frame

    bot.set("target", player)
    bot.set("tactical_grenade_clock", 0.0)
    bot.call("_try_tactical_grenade", 0.1)
    if arsenal.active_projectiles.size() != 1:
        push_error("Bot failed to deploy its smoke grenade at long engagement range")
        quit(1)
        return
    if str(arsenal.active_projectiles[0].get_meta("grenade_kind", "")) != "M18 White":
        push_error("Bot did not select the tactical smoke grenade for a long exposed approach")
        quit(1)
        return

    bot.set("smoke_grenades_left", 0)
    bot.set("frag_grenades_left", 1)
    bot.set("tactical_grenade_clock", 0.0)
    player.position = Vector3(0, 0, -10)
    bot.call("_try_tactical_grenade", 0.1)
    if arsenal.active_projectiles.size() != 2 or str(arsenal.active_projectiles[1].get_meta("grenade_kind", "")) != "M67-T":
        push_error("Bot failed to deploy a fragmentation grenade at close tactical range")
        quit(1)
        return

    bot.set_meta("bot_role", "defender")
    bot.global_position = Vector3(-32, 0, -16)
    manager.set("bomb_state", "planted")
    if not bool(bot.call("_process_demolition_objective", 0.1)):
        push_error("Defender bot could not begin a bomb defuse action")
        quit(1)
        return
    if str(manager.get("action_kind")) != "defuse" or str(manager.get("action_team")) != "blue":
        push_error("Bot defuse action did not bind to the defending team")
        quit(1)
        return

    print("BLACK TIDE BOT TACTICAL AI TESTS PASSED")
    game_root.queue_free()
    await process_frame
    quit(0)
