extends SceneTree

const MatchFlowScreens = preload("res://scripts/ui/MatchFlowScreens.gd")

func _initialize() -> void:
    call_deferred("_run")

func _run() -> void:
    var flow = MatchFlowScreens.new()
    root.add_child(flow)
    var round_started := [false]
    flow.round_ready.connect(func(): round_started[0] = true)
    flow.begin("harbor", "BT-01", {"id": "BT-01", "category": "assault"})
    await process_frame
    assert(flow.phase == "search", "Match search phase must start")
    assert(flow.get_node_or_null("MatchSearchScreen") != null, "Search screen root missing")
    assert(flow.get_node("MatchSearchScreen").find_child("DailyContractCard", true, false) != null, "Daily contract card missing")
    assert(flow.get_node("MatchSearchScreen").find_child("DailyLeadersCard", true, false) != null, "Daily leaderboard missing")
    assert(flow.get_node("MatchSearchScreen").find_child("CancelMatchSearch", true, false) != null, "Cancel control missing")
    assert(flow.search_label.text == "ПОИСК МАТЧА  00:00", "Search timer initial text mismatch")
    flow._process(5.1)
    assert(flow.phase == "prepare", "Search must transition to pre-round preparation")
    var prep_screen := flow.get_node("PreRoundLoadoutScreen") as Control
    assert(prep_screen != null and prep_screen.visible, "Pre-round loadout screen must be visible")
    assert(flow.find_child("BLACK_TIDE_MatchFlowStage", true, false) != null, "Map 3D stage missing")
    assert(flow.find_child("MapRouteMarker", true, false) != null, "Selected map 3D route marker missing")
    assert(flow.get_node("PreRoundLoadoutScreen").find_child("LeftLoadoutPanel", true, false) != null, "Left loadout panel missing")
    assert(flow.get_node("PreRoundLoadoutScreen").find_child("RightLoadoutPanel", true, false) != null, "Right loadout panel missing")
    assert(flow.kit_buttons.size() == 3, "Three loadout presets must be available")
    assert(flow.find_child("SelectedWeapon_3D_Model", true, false) != null, "Selected weapon model missing from search case")
    flow._select_kit(2)
    assert(flow.selected_kit == 2, "Loadout preset selection did not persist")
    assert(flow.countdown_label.text.begins_with("ПРИГОТОВЬТЕСЬ!"), "Countdown title missing")
    flow._process(3.1)
    assert(round_started[0], "Round-ready signal must fire after countdown")
    print("BLACK TIDE MATCH SEARCH AND PRE-ROUND UI TESTS PASSED")
    quit(0)
