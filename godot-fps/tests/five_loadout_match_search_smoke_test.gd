extends SceneTree

const MatchFlow = preload("res://scripts/ui/MatchFlowScreens.gd")

func _initialize() -> void:
    call_deferred("_run")

func _run() -> void:
    var flow = MatchFlow.new()
    root.add_child(flow)
    await process_frame
    flow.begin("shlyuz","BT-AR01",{})
    await process_frame
    if flow.search_root == null or flow.search_root.find_child("DailyContractCard",true,false) == null:
        push_error("Match search screen is missing its active contract card")
        quit(1)
        return
    if flow.search_root.find_child("DailyLeadersCard",true,false) == null:
        push_error("Match search screen is missing its daily leaderboard card")
        quit(1)
        return
    var contract_card: Node = flow.search_root.find_child("DailyContractCard", true, false)
    var contract_progress_found := false
    for label in contract_card.find_children("*", "Label", true, false):
        if (label as Label).text == "0 / 3":
            contract_progress_found = true
            break
    if not contract_progress_found:
        push_error("Active match contract must display the requested 0/3 objective progress")
        quit(1)
        return
    flow._show_preparation()
    await process_frame
    if not flow.map_stage or flow.viewport == null or flow.viewport.get_camera_3d() == null:
        push_error("Pre-match loadout must overlay the active 3D map scene")
        quit(1)
        return
    if flow.prep_root == null or not flow.prep_root.visible or flow.kit_buttons.size() != 5:
        push_error("Pre-match screen must expose five selectable loadouts over the map")
        quit(1)
        return
    for index in range(1,6):
        var kit := flow.prep_root.find_child("PrepLoadoutKit_" + str(index),true,false) as Button
        if kit == null:
            push_error("Pre-match loadout selector is missing kit " + str(index))
            quit(1)
            return
    var state := root.get_node_or_null("BlackTideGameState")
    if state != null and state.get("loadout_presets").size() != 5:
        push_error("Persistent player profile does not expose five loadout presets")
        quit(1)
        return
    flow.queue_free()
    await process_frame
    print("BLACK TIDE FIVE LOADOUT AND MATCH SEARCH TESTS PASSED")
    quit(0)
