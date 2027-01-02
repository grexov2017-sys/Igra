extends SceneTree

const MatchFlowScreens = preload("res://scripts/ui/MatchFlowScreens.gd")

func _initialize() -> void:
    call_deferred("_run")

func _expect(condition: bool, message: String) -> bool:
    if condition:
        return true
    push_error("BLACK TIDE MATCH FLOW TEST FAILED: " + message)
    quit(1)
    return false

func _run() -> void:
    var game_state := root.get_node_or_null("BlackTideGameState")
    if not _expect(game_state != null, "BlackTideGameState autoload is missing"):
        return

    var presets: Array[Dictionary] = [
        {"weapon":"BT-AR01","secondary":"BT-PT01","throwable":"M67-T","knife":"BT-BL01","specialization":"assault","helmet":"helmet-alpha","vest":"vest_01","glove":"glove-alpha","consumables":"stim-alpha","grenades":2,"stimulants":1},
        {"weapon":"BT-SMG01","secondary":"BT-PT02","throwable":"M18 White","knife":"BT-BL02","specialization":"recon","helmet":"helmet-bravo","vest":"vest_02","glove":"glove-bravo","consumables":"adrenaline","grenades":1,"stimulants":2},
        {"weapon":"BT-SR01","secondary":"BT-PT03","throwable":"M67-T","knife":"BT-BL03","specialization":"marksman","helmet":"helmet-charlie","vest":"vest_03","glove":"glove-charlie","consumables":"medkit","grenades":1,"stimulants":1},
        {"weapon":"BT-MG01","secondary":"BT-PT01","throwable":"M67-T","knife":"BT-BL01","specialization":"support","helmet":"helmet-delta","vest":"vest_04","glove":"glove-delta","consumables":"medkit","grenades":2,"stimulants":0},
        {"weapon":"BT-SG01","secondary":"BT-PT02","throwable":"M18 White","knife":"BT-BL02","specialization":"breacher","helmet":"helmet-echo","vest":"vest_05","glove":"glove-echo","consumables":"stim-alpha","grenades":1,"stimulants":2}
    ]
    game_state.set("loadout_presets", presets)
    game_state.set("active_loadout_index", 0)
    game_state.set("equipped_loadout", presets[0].duplicate(true))

    var flow = MatchFlowScreens.new()
    root.add_child(flow)
    var launched_loadouts: Array[Dictionary] = []
    flow.round_ready.connect(func(loadout: Dictionary):
        launched_loadouts.append(loadout.duplicate(true))
    )
    flow.begin("harbor", "BT-AR01", {"id":"BT-AR01","name":"Вектор","category":"assault"})
    await process_frame

    if not _expect(is_instance_valid(flow) and flow.phase == "search", "Match search phase did not start"):
        return
    if not _expect(flow.search_root != null and flow.search_root.find_child("DailyContractCard", true, false) != null, "Daily contract card is missing"):
        return
    if not _expect(flow.search_root.find_child("DailyLeadersCard", true, false) != null, "Daily leaderboard card is missing"):
        return
    if not _expect(flow.search_root.find_child("CancelMatchSearch", true, false) != null, "Cancel-search control is missing"):
        return
    if not _expect(flow.search_label != null and flow.search_label.text == "ПОИСК МАТЧА  00:00", "Search timer initial text is incorrect"):
        return
    if not _expect(flow.find_child("SelectedWeapon_3D_Model", true, false) != null, "Selected 3D weapon preview is missing from the search stage"):
        return

    flow._process(5.1)
    if not _expect(flow.phase == "prepare", "Search did not transition to pre-round preparation"):
        return
    var prep_screen := flow.get_node_or_null("PreRoundLoadoutScreen") as Control
    if not _expect(prep_screen != null and prep_screen.visible, "Pre-round loadout overlay is not visible"):
        return
    if not _expect(flow.map_stage and flow.viewport != null and flow.viewport.get_camera_3d() != null, "The selected 3D battle map is not active behind the overlay"):
        return
    if not _expect(flow.find_child("BLACK_TIDE_MatchFlowStage", true, false) != null, "3D match-flow stage is missing"):
        return
    if not _expect(flow.find_child("SelectedMapPanorama", true, false) != null, "Selected battle-map panorama is missing"):
        return
    if not _expect(prep_screen.find_child("LeftLoadoutPanel", true, false) != null and prep_screen.find_child("RightLoadoutPanel", true, false) != null, "Both loadout equipment panels must be visible"):
        return
    if not _expect(flow.kit_buttons.size() == 5, "The pre-match selector must expose all five loadout presets"):
        return
    for index in range(1, 6):
        var kit := prep_screen.find_child("PrepLoadoutKit_" + str(index), true, false) as Button
        if not _expect(kit != null, "Loadout selector " + str(index) + " is missing"):
            return

    var weapon_line := prep_screen.find_child("Loadout_weapon", true, false) as Label
    var secondary_line := prep_screen.find_child("Loadout_secondary", true, false) as Label
    var vest_line := prep_screen.find_child("Loadout_vest", true, false) as Label
    if not _expect(weapon_line != null and weapon_line.text == "Основное: BT-AR01 «Вектор»", "Preset 1 primary weapon was not loaded"):
        return
    if not _expect(secondary_line != null and secondary_line.text == "Второе: BT-PT01 «Искра»", "Preset 1 secondary weapon was not loaded"):
        return

    flow._select_kit(1)
    if not _expect(flow.selected_kit == 1 and int(game_state.get("active_loadout_index")) == 1, "Preset 2 selection did not update GameState"):
        return
    if not _expect(weapon_line.text == "Основное: BT-SMG01 «Шершень»", "Preset 2 primary weapon did not refresh"):
        return
    flow._select_kit(2)
    if not _expect(flow.selected_kit == 2 and int(game_state.get("active_loadout_index")) == 2, "Preset 3 selection did not update GameState"):
        return
    if not _expect(weapon_line.text == "Основное: BT-SR01 «Призрак»", "Preset 3 primary weapon did not refresh"):
        return

    flow._process(3.1)
    if not _expect(launched_loadouts.size() == 1, "Round-ready signal did not fire exactly once after countdown"):
        return
    if not _expect(str(launched_loadouts[0].get("weapon", "")) == "BT-SR01", "Selected preset was not passed to match start"):
        return

    print("BLACK TIDE MATCH SEARCH AND PRE-ROUND UI TESTS PASSED")
    quit(0)
