extends SceneTree

const MatchManagerScript = preload("res://scripts/core/MultiplayerMatchManager.gd")

func _initialize() -> void:
    call_deferred("_run")

func _run() -> void:
    var manager: Node = MatchManagerScript.new()
    root.add_child(manager)

    manager.snapshot = {"blue": [], "red": [], "phase": "waiting"}
    if manager.team_slots("blue") != 5 or manager.team_slots("red") != 5:
        push_error("A new 5v5 room must expose five slots for each team")
        quit(1)
        return

    manager.snapshot["blue"] = [{"player_id":"b1"},{"player_id":"b2"},{"player_id":"b3"}]
    manager.snapshot["red"] = [{"player_id":"r1"}]
    if manager.team_slots("blue") != 2 or manager.team_slots("red") != 4:
        push_error("Squad capacity must track each team's occupied slots independently")
        quit(1)
        return

    for index in range(5):
        (manager.snapshot["red"] as Array).append({"player_id":"r"+str(index+2)})
    if manager.team_slots("red") != 0:
        push_error("A full five-player team must not advertise free squad slots")
        quit(1)
        return

    (manager.snapshot["red"] as Array).append({"player_id":"overflow"})
    if manager.team_slots("red") != 0:
        push_error("An over-capacity snapshot must clamp free squad slots to zero")
        quit(1)
        return

    if manager.team_slots("spectator") != 0 or manager.team_slots("") != 0:
        push_error("Unknown teams must not expose joinable 5v5 slots")
        quit(1)
        return

    manager.snapshot["blue"] = "invalid"
    if manager.team_slots("blue") != 0:
        push_error("Malformed team snapshots must fail closed instead of advertising free slots")
        quit(1)
        return

    print("BLACK TIDE 5V5 SQUAD CAPACITY TESTS PASSED")
    manager.queue_free()
    await process_frame
    quit(0)
