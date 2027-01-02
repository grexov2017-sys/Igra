extends SceneTree

const Progression = preload("res://scripts/core/ProgressionSystem.gd")

func _initialize() -> void:
    call_deferred("_run")

func _run() -> void:
    var save_path := "user://black_tide_progression.json"
    if FileAccess.file_exists(save_path):
        DirAccess.remove_absolute(ProjectSettings.globalize_path(save_path))
    var progression := Progression.new()
    progression.name = "ProgressionAnalyticsSmoke"
    root.add_child(progression)
    await process_frame
    progression.begin_match("shlyuz")
    progression.record_kill("rifle", true, true)
    progression.record_death(false)
    progression.record_assist()
    progression.award_match(1, true, {"map":"shlyuz","mode":"team_deathmatch","score":18})
    var stats: Dictionary = progression.get("stats")
    var weapons: Dictionary = stats.get("weapon_kills", {})
    var maps: Dictionary = stats.get("favorite_maps", {})
    var history: Array = stats.get("match_history", [])
    if int(stats.get("kills", 0)) != 1 or int(stats.get("headshots", 0)) != 1:
        push_error("Progression analytics did not persist confirmed kills and headshots")
        quit(1)
        return
    if int(stats.get("deaths", 0)) != 1 or int(stats.get("assists", 0)) != 1 or int(stats.get("dominations", 0)) != 1:
        push_error("Progression analytics missed death, assist or domination events")
        quit(1)
        return
    if int(stats.get("wins", 0)) != 1 or int(stats.get("matches_played", 0)) != 1 or int(stats.get("best_score", 0)) != 18:
        push_error("Progression analytics did not record match outcome and score")
        quit(1)
        return
    if int(weapons.get("rifle", 0)) != 1 or int(maps.get("shlyuz", 0)) != 1 or history.size() != 1:
        push_error("Progression analytics did not record weapon class, favourite map and match history")
        quit(1)
        return
    progression.queue_free()
    await process_frame
    var restored := Progression.new()
    restored.name = "ProgressionAnalyticsReload"
    root.add_child(restored)
    await process_frame
    var restored_stats: Dictionary = restored.get("stats")
    var restored_history: Array = restored_stats.get("match_history", [])
    if int(restored_stats.get("kills", 0)) != 1 or restored_history.size() != 1:
        push_error("Progression analytics did not survive a save/reload cycle")
        quit(1)
        return
    restored.queue_free()
    await process_frame
    if FileAccess.file_exists(save_path):
        DirAccess.remove_absolute(ProjectSettings.globalize_path(save_path))
    print("BLACK TIDE PROGRESSION ANALYTICS PERSISTENCE TESTS PASSED")
    quit(0)
