extends SceneTree

const MatchFlowScreens = preload("res://scripts/ui/MatchFlowScreens.gd")

func _initialize() -> void:
    call_deferred("_run")

func _run() -> void:
    var game_state := root.get_node("BlackTideGameState")
    var presets: Array[Dictionary] = [
        {"weapon":"BT-AR01","secondary":"BT-PT01","throwable":"M67-T","knife":"BT-BL01","specialization":"assault","helmet":"helmet-alpha","vest":"vest_01","glove":"glove-alpha","consumables":"stim-alpha","grenades":2,"stimulants":1},
        {"weapon":"BT-SMG01","secondary":"BT-PT02","throwable":"M18 White","knife":"BT-BL02","specialization":"recon","helmet":"helmet-bravo","vest":"vest_02","glove":"glove-bravo","consumables":"adrenaline","grenades":1,"stimulants":2},
        {"weapon":"BT-SR01","secondary":"BT-PT03","throwable":"M67-T","knife":"BT-BL03","specialization":"marksman","helmet":"helmet-charlie","vest":"vest_03","glove":"glove-charlie","consumables":"medkit","grenades":1,"stimulants":1}
    ]
    game_state.set("loadout_presets", presets)
    game_state.set("active_loadout_index", 0)
    game_state.set("equipped_loadout", presets[0].duplicate(true))
    var flow = MatchFlowScreens.new()
    root.add_child(flow)
    var round_started := [false]
    var launched_loadout: Array[Dictionary] = []
    flow.round_ready.connect(func(loadout: Dictionary):
        round_started[0] = true
        launched_loadout.append(loadout.duplicate(true)))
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
    assert(flow.find_child("SelectedMapPanorama", true, false) != null, "Actual selected battle map 3D panorama missing")
    assert(flow.get_node("PreRoundLoadoutScreen").find_child("LeftLoadoutPanel", true, false) != null, "Left loadout panel missing")
    assert(flow.get_node("PreRoundLoadoutScreen").find_child("RightLoadoutPanel", true, false) != null, "Right loadout panel missing")
    assert(flow.kit_buttons.size() == 3, "Three loadout presets must be available")
    assert(flow.find_child("SelectedWeapon_3D_Model", true, false) != null, "Selected weapon model missing from search case")
    var weapon_line := flow.find_child("Loadout_weapon", true, false) as Label
    var secondary_line := flow.find_child("Loadout_secondary", true, false) as Label
    var vest_line := flow.find_child("Loadout_vest", true, false) as Label
    assert(weapon_line != null and weapon_line.text == "Основное: BT-AR01 «Вектор»", "Kit 1 primary weapon was not loaded")
    assert(secondary_line != null and secondary_line.text == "Второе: BT-PT01 «Искра»", "Kit 1 secondary weapon was not loaded")
    assert(vest_line != null and vest_line.text == "Бронежилет: BT-V01 «Лёгкий»", "Kit 1 vest was not loaded")
    flow._select_kit(1)
    assert(flow.selected_kit == 1 and game_state.get("active_loadout_index") == 1, "Kit 2 selection did not update GameState")
    assert(weapon_line.text == "Основное: BT-SMG01 «Шершень»" and secondary_line.text == "Второе: BT-PT02 «Сигма»", "Kit 2 did not refresh the left loadout panel")
    assert(vest_line.text == "Бронежилет: BT-V02 «Разведчик»", "Kit 2 did not refresh the right loadout panel")
    flow._select_kit(2)
    assert(flow.selected_kit == 2 and game_state.get("active_loadout_index") == 2, "Kit 3 selection did not update GameState")
    assert(weapon_line.text == "Основное: BT-SR01 «Призрак»" and secondary_line.text == "Второе: BT-PT03 «Точка»", "Kit 3 did not refresh the left loadout panel")
    assert(vest_line.text == "Бронежилет: BT-V03 «Штурм»", "Kit 3 did not refresh the right loadout panel")
    assert(flow.countdown_label.text.begins_with("ПРИГОТОВЬТЕСЬ!"), "Countdown title missing")
    flow._process(3.1)
    assert(round_started[0], "Round-ready signal must fire after countdown")
    assert(launched_loadout.size() == 1 and str(launched_loadout[0].get("weapon", "")) == "BT-SR01", "Selected kit was not passed to match start")
    print("BLACK TIDE MATCH SEARCH AND PRE-ROUND UI TESTS PASSED")
    quit(0)
