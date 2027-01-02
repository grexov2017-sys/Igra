extends SceneTree

var _pressed_count := 0
var _tab_change_count := 0
var _clicked_ids: Dictionary = {}
var _connected_actions := 0
var _excluded_transactions := 0
var _manual_actions_verified := 0

func _initialize() -> void:
    call_deferred("_run")

func _run() -> void:
    var scene := load("res://scenes/boot_loading.tscn") as PackedScene
    if scene == null:
        push_error("BLACK TIDE click regression could not load boot scene")
        quit(1)
        return
    var instance := scene.instantiate()
    root.add_child(instance)
    await create_timer(8.0).timeout
    var loadout_kit_two := root.find_child("LoadoutKit_2", true, false) as Button
    var game_state := root.find_child("BlackTideGameState", true, false)
    if loadout_kit_two == null or game_state == null:
        push_error("Three persistent loadout presets are not connected to the lobby")
        quit(1)
        return
    loadout_kit_two.pressed.emit()
    await process_frame
    if int(game_state.get("active_loadout_index")) != 1:
        push_error("Selecting loadout kit 2 did not persist its active preset")
        quit(1)
        return
    _manual_actions_verified += 1
    var loadout_kit_one := root.find_child("LoadoutKit_1", true, false) as Button
    if loadout_kit_one != null:
        loadout_kit_one.pressed.emit()
        await process_frame
    var profile_nav := root.find_child("Navigation_profile", true, false) as Button
    if profile_nav == null:
        push_error("BLACK TIDE loadout hub is missing its operator navigation action")
        quit(1)
        return
    var required_navigation := [
        "Navigation_profile",
        "Navigation_arsenal",
        "Navigation_equipment",
        "Navigation_mastery",
        "Navigation_glory",
        "Navigation_store",
        "Navigation_settings"
    ]
    for navigation_id in required_navigation:
        var navigation_button := root.find_child(navigation_id, true, false) as Button
        if navigation_button == null or navigation_button.text.is_empty():
            push_error("BLACK TIDE operational hub is missing ordered navigation: " + navigation_id)
            quit(1)
            return
    profile_nav.pressed.emit()
    await process_frame
    var profile_menu := root.find_child("ProfileAndOperationsMenu", true, false)
    if profile_menu == null or not (profile_menu as CanvasLayer).visible:
        push_error("Profile navigation did not open the exclusive profile screen")
        quit(1)
        return
    if profile_menu.find_child("ProfileIdentityBanner", true, false) == null:
        push_error("Profile tab did not render its operator identity banner")
        quit(1)
        return
    var stats_tab := _find_button_by_text(profile_menu, "СТАТИСТИКА")
    if stats_tab == null:
        push_error("Profile screen is missing its separate statistics tab")
        quit(1)
        return
    stats_tab.pressed.emit()
    await process_frame
    if str(profile_menu.get("active_page")) != "stats" or profile_menu.find_child("StatisticsPageHeader", true, false) == null:
        push_error("Statistics tab did not render its dedicated analytics page")
        quit(1)
        return
    _manual_actions_verified += 1
    profile_menu.call("open_page", "equipment")
    await process_frame
    var gear_studio_button := profile_menu.find_child("OpenGearInspectionStudio", true, false) as Button
    if gear_studio_button == null:
        push_error("Equipment page is missing its interactive 3D gear studio entry")
        quit(1)
        return
    gear_studio_button.pressed.emit()
    await process_frame
    var gear_studio := profile_menu.find_child("GearInspectionStudio3D", true, false)
    if gear_studio == null:
        push_error("Equipment page did not open the 3D inspection studio")
        quit(1)
        return
    var gear_studio_close := _find_button_by_text(gear_studio, "ЗАКРЫТЬ")
    if gear_studio_close == null:
        push_error("3D gear studio is missing its close action")
        quit(1)
        return
    gear_studio_close.pressed.emit()
    await process_frame
    profile_menu.call("open_page", "cards")
    await process_frame
    for rarity in ["common", "rare", "epic", "legendary"]:
        if profile_menu.find_child("BusinessCardRarity_" + rarity, true, false) == null:
            push_error("Business card screen is missing rarity tab: " + rarity)
            quit(1)
            return
    profile_menu.call("open_page", "medals")
    await process_frame
    for slot_index in range(1, 3):
        if profile_menu.find_child("MedalSlot_" + str(slot_index), true, false) == null:
            push_error("Medal screen is missing slot " + str(slot_index))
            quit(1)
            return
    profile_menu.call("open_page", "store")
    await process_frame
    for bank_tab in ["overview", "credits", "gold", "keys", "tokens", "history"]:
        if profile_menu.find_child("BankTab_" + bank_tab, true, false) == null:
            push_error("Bank screen is missing tab: " + bank_tab)
            quit(1)
            return
    var profile_close := _find_button_by_text(profile_menu, "ЗАКРЫТЬ")
    if profile_close != null:
        profile_close.pressed.emit()
    await process_frame
    var settings_button := root.find_child("SettingsButton", true, false) as Button
    if settings_button == null:
        push_error("Loadout hub is missing its settings entry")
        quit(1)
        return
    settings_button.pressed.emit()
    await process_frame
    await process_frame
    var settings_menu := root.find_child("SettingsMenu", true, false)
    var settings_hud := root.find_child("BattleHUD", true, false)
    if settings_menu == null and settings_hud != null:
        settings_menu = settings_hud.get("settings_menu") as Node
    var settings_tabs: TabContainer = null
    if settings_menu != null:
        settings_tabs = settings_menu.get("tabs") as TabContainer
    if settings_tabs == null or settings_tabs.get_tab_count() != 4:
        push_error("Settings screen must expose four readable control, media, language and account tabs; menu=%s tabs=%s count=%d" % [str(settings_menu), str(settings_tabs), settings_tabs.get_tab_count() if settings_tabs != null else -1])
        quit(1)
        return
    var expected_settings_tabs := ["УПРАВЛЕНИЕ", "МЕДИА", "ЯЗЫК", "УЧЕТНАЯ ЗАПИСЬ"]
    for tab_index in range(expected_settings_tabs.size()):
        var actual_tab := settings_tabs.get_child(tab_index)
        if actual_tab == null or actual_tab.name != expected_settings_tabs[tab_index]:
            push_error("Settings tab %d must be %s, got %s" % [tab_index, expected_settings_tabs[tab_index], actual_tab.name if actual_tab != null else "missing"])
            quit(1)
            return
        settings_tabs.current_tab = tab_index
        await process_frame
    if settings_menu.has_method("close_menu"):
        settings_menu.call("close_menu")
    var mastery_nav := root.find_child("Navigation_mastery", true, false) as Button
    if mastery_nav == null:
        push_error("Loadout hub is missing mastery navigation")
        quit(1)
        return
    mastery_nav.pressed.emit()
    await process_frame
    var mastery_menu := root.find_child("MasteryMenu", true, false)
    if mastery_menu == null or not (mastery_menu as CanvasLayer).visible:
        push_error("Mastery navigation did not open its dedicated screen")
        quit(1)
        return
    for tab_name in ["АТАКА","УСИЛЕНИЕ","ЗДОРОВЬЕ","МЕТКОСТЬ","ЗАЩИТА"]:
        if mastery_menu.find_child("MasteryTab_" + tab_name, true, false) == null:
            push_error("Mastery screen is missing category tab: " + tab_name)
            quit(1)
            return
    var defense_tab := mastery_menu.find_child("MasteryTab_ЗАЩИТА", true, false) as Button
    defense_tab.pressed.emit()
    await process_frame
    if str(mastery_menu.get("selected_tab")) != "ЗАЩИТА":
        push_error("Mastery category tab did not switch the perk grid")
        quit(1)
        return
    var mastery_close := _find_button_by_text(mastery_menu, "ЗАКРЫТЬ")
    if mastery_close != null:
        mastery_close.pressed.emit()
    await process_frame
    var total_tabs := 0
    for pass_index in range(24):
        var controls: Array[Node] = []
        _collect_controls(root, controls)
        var new_controls := 0
        for control in controls:
            if not is_instance_valid(control):
                continue
            var instance_id := control.get_instance_id()
            if _clicked_ids.has(instance_id):
                continue
            if control is BaseButton:
                var button := control as BaseButton
                if button.disabled or not button.is_visible_in_tree():
                    continue
                if _is_transaction_control(button):
                    _excluded_transactions += 1
                    _clicked_ids[instance_id] = true
                    continue
                _clicked_ids[instance_id] = true
                new_controls += 1
                if not button.get_signal_connection_list("pressed").is_empty():
                    _connected_actions += 1
                var probe := Callable(self, "_on_button_probe")
                button.pressed.connect(probe)
                button.emit_signal("pressed")
                await process_frame
                if is_instance_valid(button) and button.pressed.is_connected(probe):
                    button.pressed.disconnect(probe)
            elif control is TabBar:
                var tabs := control as TabBar
                if tabs.tab_count <= 1 or not tabs.is_visible_in_tree():
                    continue
                _clicked_ids[instance_id] = true
                new_controls += 1
                total_tabs += tabs.tab_count
                var probe := Callable(self, "_on_tab_probe")
                tabs.tab_changed.connect(probe)
                for tab_index in range(tabs.tab_count):
                    tabs.current_tab = tab_index
                    await process_frame
                if tabs.tab_changed.is_connected(probe):
                    tabs.tab_changed.disconnect(probe)
                if _tab_change_count == 0:
                    push_error("TabBar did not emit tab_changed: " + str(tabs.get_path()))
                    quit(1)
                    return
        if new_controls == 0:
            break
    if _pressed_count == 0 and _manual_actions_verified == 0:
        push_error("BLACK TIDE click regression did not execute any verified runtime button action")
        quit(1)
        return
    var combat_hud := root.find_child("BattleHUD", true, false)
    var match_manager := root.find_child("GameManager", true, false)
    if combat_hud == null or match_manager == null:
        push_error("Combat HUD or match manager is missing from the boot scene")
        quit(1)
        return
    if combat_hud.find_child("ExtractionHUD", true, false) == null or combat_hud.find_child("ExtractionHoldProgress", true, false) == null:
        push_error("Extraction HUD is missing carried-loot or ten-second progress widgets")
        quit(1)
        return
    if combat_hud.find_child("KnifeFightStatus", true, false) == null:
        push_error("Knife fight HUD indicator is missing")
        quit(1)
        return
    combat_hud.call("set_combat_hud_visible", true)
    match_manager.set("mode", "shlyuz_extraction")
    combat_hud.call("_update_special_mode_hud")
    if not (combat_hud.find_child("ExtractionHUD", true, false) as Control).visible:
        push_error("Extraction HUD did not activate for extraction mode")
        quit(1)
        return
    match_manager.call("add_extraction_loot", "local_player", 240, "RegressionLoot")
    var loot_label := combat_hud.find_child("ExtractionLoot", true, false) as Label
    if loot_label == null or not loot_label.text.contains("240 CR") or not loot_label.text.contains("1 ПРЕДМЕТОВ"):
        push_error("Extraction HUD did not reflect carried loot and Credits")
        quit(1)
        return
    combat_hud.call("_on_extraction_state_changed", "holding", 5)
    var hold_progress := combat_hud.find_child("ExtractionHoldProgress", true, false) as ProgressBar
    if hold_progress == null or hold_progress.value < 4.9:
        push_error("Extraction HUD did not render the ten-second hold progress")
        quit(1)
        return
    match_manager.set("mode", "knife_fight")
    combat_hud.call("_update_special_mode_hud")
    if not (combat_hud.find_child("KnifeFightStatus", true, false) as Control).visible:
        push_error("Knife fight indicator did not activate for knife mode")
        quit(1)
        return
    combat_hud.call("_show_post_match_summary", "blue", false)
    if (combat_hud.find_child("ExtractionHUD", true, false) as Control).visible:
        push_error("Combat-only extraction HUD remained visible over post-match/menu UI")
        quit(1)
        return
    var summary := combat_hud.find_child("PostMatchSummary", true, false)
    if summary == null or summary.find_child("PostMatchOutcome", true, false) == null or summary.find_child("PostMatchRewards", true, false) == null:
        push_error("Post-match summary is missing outcome or rewards")
        quit(1)
        return
    if summary.find_child("PlayAgainButton", true, false) == null or summary.find_child("ReturnToHangarButton", true, false) == null:
        push_error("Post-match summary is missing replay or hangar navigation")
        quit(1)
        return
    var hangar_button := summary.find_child("ReturnToHangarButton", true, false) as Button
    hangar_button.pressed.emit()
    await process_frame
    var lobby_after_match := root.find_child("Lobby3D", true, false) as CanvasLayer
    if lobby_after_match == null or not lobby_after_match.visible or (combat_hud as CanvasLayer).visible:
        push_error("Post-match hangar action did not restore the 3D hangar and hide combat HUD")
        quit(1)
        return
    print("BLACK TIDE FULL UI CLICK REGRESSION PASSED: %d button presses, %d connected actions, %d tab slots, %d protected purchase controls" % [_pressed_count, _connected_actions, total_tabs, _excluded_transactions])
    if is_instance_valid(instance):
        instance.queue_free()
    await process_frame
    quit(0)

func _find_button_by_text(node: Node, target: String) -> Button:
    for child in node.get_children():
        if child is Button and (child as Button).text == target:
            return child as Button
        var nested := _find_button_by_text(child, target)
        if nested != null:
            return nested
    return null

func _collect_controls(node: Node, output: Array[Node]) -> void:
    if node is BaseButton or node is TabBar:
        output.append(node)
    for child in node.get_children():
        _collect_controls(child, output)

func _is_transaction_control(button: BaseButton) -> bool:
    var identity := str(button.name).to_lower()
    if button is Button:
        identity += " " + (button as Button).text.to_lower()
    for token in ["purchase", "buy", "checkout", "оплатить", "купить", "покупка", "real money", "реальные деньги"]:
        if identity.contains(token):
            return true
    return false

func _on_button_probe() -> void:
    _pressed_count += 1

func _on_tab_probe(_tab: int) -> void:
    _tab_change_count += 1
