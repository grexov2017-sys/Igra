extends SceneTree

const MatchFlowScript = preload("res://scripts/ui/MatchFlowScreens.gd")

func _initialize() -> void:
    call_deferred("_run")

func _run() -> void:
    var root_node := Control.new()
    root_node.name = "BlackTide"
    root.add_child(root_node)
    current_scene = root_node

    var flow := MatchFlowScript.new()
    root_node.add_child(flow)
    var panel := VBoxContainer.new()
    root_node.add_child(panel)
    var heading := Label.new()
    heading.text = "ЛУЧШИЕ ИГРОКИ ДНЯ"
    panel.add_child(heading)

    var rows: Array[Dictionary] = [
        {"player_id":"a","display_name":"ALPHA","kills":9,"headshots":2,"assists":1,"dominations":1},
        {"player_id":"b","display_name":"BRAVO","kills":5,"headshots":8,"assists":2,"dominations":0},
        {"player_id":"c","display_name":"CHARLIE","kills":3,"headshots":1,"assists":7,"dominations":2},
        {"player_id":"d","display_name":"DELTA","kills":2,"headshots":3,"assists":0,"dominations":6}
    ]
    flow.call("_render_daily_leaders", panel, rows)
    var rendered := ""
    for child in panel.get_children():
        if child is Label:
            rendered += (child as Label).text + "\n"
    for category in ["УСТРАНЕНИЯ", "ХЕДШОТЫ", "ДОМИНАЦИИ", "ПОМОЩЬ"]:
        if not rendered.contains(category):
            push_error("Daily combat leaderboard is missing category: " + category)
            quit(1)
            return
    if not rendered.contains("ALPHA") or not rendered.contains("BRAVO") or not rendered.contains("CHARLIE") or not rendered.contains("DELTA"):
        push_error("Daily combat leaderboard did not render the metric leaders")
        quit(1)
        return
    print("BLACK TIDE DAILY COMBAT LEADERBOARD UI TESTS PASSED")
    root_node.queue_free()
    await process_frame
    quit(0)
