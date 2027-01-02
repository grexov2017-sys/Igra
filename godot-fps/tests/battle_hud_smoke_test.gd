extends SceneTree

const PlayerScript = preload("res://scripts/player/PlayerController.gd")
const MatchScript = preload("res://scripts/core/GameManager.gd")
const StoreScript = preload("res://scripts/store/StoreSystem.gd")
const VehiclesScript = preload("res://scripts/vehicles/VehicleManager.gd")
const HUDScript = preload("res://scripts/ui/BattleHUD.gd")
const WeaponCatalog = preload("res://scripts/weapons/WeaponCatalog.gd")
const GrenadeArsenalScript = preload("res://scripts/weapons/GrenadeArsenal.gd")
const KillstreakScript = preload("res://scripts/core/KillstreakSystem.gd")

func _initialize() -> void:
    call_deferred("_run")

func _run() -> void:
    var game_root := Node3D.new()
    game_root.name = "BlackTide"
    root.add_child(game_root)
    current_scene = game_root
    var grenade_arsenal := GrenadeArsenalScript.new()
    grenade_arsenal.name = "GrenadeArsenal"
    game_root.add_child(grenade_arsenal)
    var killstreak_system := KillstreakScript.new()
    killstreak_system.name = "KillstreakSystem"
    game_root.add_child(killstreak_system)

    var player := PlayerScript.new()
    player.name = "Player"
    game_root.add_child(player)

    var first_person_rig := Node3D.new()
    var rig_mesh := MeshInstance3D.new()
    rig_mesh.mesh = BoxMesh.new()
    first_person_rig.add_child(rig_mesh)
    player.add_child(first_person_rig)
    player.isolate_first_person_viewmodel(first_person_rig)
    if player.camera.cull_mask != 1 or rig_mesh.layers != 2:
        push_error("Local third-person operator must be excluded from FPS camera while remaining on remote render layer")
        quit(1)
        return
    if player.weapon.get_parent() != player.camera:
        push_error("First-person weapon viewmodel must remain attached to the active camera")
        quit(1)
        return

    var manager := MatchScript.new()
    manager.name = "GameManager"
    game_root.add_child(manager)

    var store := StoreScript.new()
    store.name = "StoreSystem"
    game_root.add_child(store)

    var vehicles := VehiclesScript.new()
    vehicles.name = "VehicleManager"
    game_root.add_child(vehicles)
    vehicles.setup(player)

    var hud: CanvasLayer = HUDScript.new()
    hud.name = "BattleHUD"
    game_root.add_child(hud)
    hud.setup(player, manager, store, vehicles)
    await process_frame

    hud.set_combat_hud_visible(false)
    for menu_hidden_name in ["MatchScore", "AmmoCounter", "HealthArmor", "FireButton", "AimButton", "MovementPad", "TacticalGPS", "OperationsButton"]:
        var hidden_control := hud.find_child(menu_hidden_name, true, false) as CanvasItem
        if hidden_control == null or hidden_control.visible:
            push_error("Combat-only HUD element remained visible in menu mode: " + menu_hidden_name)
            quit(1)
            return
    hud.set_combat_hud_visible(true)
    for battle_visible_name in ["MatchScore", "AmmoCounter", "HealthArmor", "FireButton", "AimButton", "MovementPad", "TacticalGPS", "OperationsButton"]:
        var battle_control := hud.find_child(battle_visible_name, true, false) as CanvasItem
        if battle_control == null or not battle_control.visible:
            push_error("Combat HUD element did not restore for active battle: " + battle_visible_name)
            quit(1)
            return

    var inspector: Node = hud.find_child("WeaponInspector3D",true,false)
    if inspector == null or inspector.find_child("EquipInspectedWeapon",true,false) == null or inspector.find_child("UpgradeInspectedWeapon",true,false) == null:
        push_error("Arsenal inspector is missing equip or upgrade actions")
        quit(1)
        return
    for category_name in ["Category_primary", "Category_sidearm", "Category_armor", "Category_gloves"]:
        if inspector.find_child(category_name, true, false) == null:
            push_error("Arsenal inspector is missing category: " + category_name)
            quit(1)
            return
    if inspector.find_child("WeaponInspectionStage", true, false) == null or inspector.find_child("EquipInspectedWeapon", true, false) == null:
        push_error("Arsenal 3D studio or its live equipment action is missing")
        quit(1)
        return
    var original_weapon_id := str(player.weapon.get("weapon_id"))
    var test_weapon := WeaponCatalog.get_weapon("BT-AR02")
    if test_weapon.is_empty() or not bool(player.weapon.call("equip_catalog_weapon",test_weapon)):
        push_error("Arsenal could not equip a catalog weapon into the live combat weapon system")
        quit(1)
        return
    if str(player.weapon.get("weapon_id")) != "BT-AR02" or int(player.weapon.get("ammo")) != int(test_weapon.get("magazine",30)):
        push_error("Equipped weapon stats and magazine were not applied to combat state")
        quit(1)
        return
    var original_data := WeaponCatalog.get_weapon(original_weapon_id)
    if not original_data.is_empty():
        player.weapon.call("equip_catalog_weapon",original_data)
    var primary_data := WeaponCatalog.get_weapon("BT-AR01")
    var secondary_data := WeaponCatalog.get_weapon("BT-PT01")
    var knife_data := WeaponCatalog.get_weapon("BT-BL01")
    if primary_data.is_empty() or secondary_data.is_empty() or knife_data.is_empty() or not bool(player.weapon.call("configure_loadout", primary_data, secondary_data, knife_data)):
        push_error("Selected primary and secondary kit weapons could not be configured")
        quit(1)
        return
    player.weapon.call("toggle_weapon")
    if str(player.weapon.get("weapon_id")) != "BT-PT01" or str(player.weapon.get("active_loadout_slot")) != "secondary":
        push_error("Mobile weapon swap did not equip the selected secondary sidearm")
        quit(1)
        return
    player.weapon.call("toggle_weapon")
    if str(player.weapon.get("weapon_id")) != "BT-BL01" or str(player.weapon.get("active_loadout_slot")) != "knife":
        push_error("Mobile weapon swap did not equip the selected knife")
        quit(1)
        return
    player.weapon.call("toggle_weapon")
    if str(player.weapon.get("weapon_id")) != "BT-AR01" or str(player.weapon.get("active_loadout_slot")) != "primary":
        push_error("Mobile weapon swap did not restore the selected primary weapon")
        quit(1)
        return

    for node_name in ["MatchScore", "AmmoCounter", "HealthArmor", "MovementPad", "FireButton", "AimButton", "ReloadButton", "JumpButton", "CrouchButton", "SwapWeaponButton", "GrenadeButton", "OperationsButton", "GPSButton"]:
        if hud.find_child(node_name, true, false) == null:
            push_error("Missing primary combat HUD control: " + node_name)
            quit(1)
            return

    var fire_control := hud.find_child("FireButton",true,false) as Button
    if fire_control == null or fire_control.custom_minimum_size.x > 76.0 or fire_control.custom_minimum_size.y > 76.0:
        push_error("Primary fire control exceeds the mobile compact touch target")
        quit(1)
        return
    if not fire_control.button_down.is_connected(Callable(hud, "_begin_fire")) or not fire_control.button_up.is_connected(Callable(hud, "_end_fire")):
        push_error("Mobile fire control must support press-and-hold automatic fire and release")
        quit(1)
        return
    if hud.find_child("HealthBar", true, false) == null or hud.find_child("ArmorBar", true, false) == null:
        push_error("Combat HUD is missing live health and armor bars")
        quit(1)
        return
    for panel_name in ["ScorePanel", "WalletPanel", "AmmoPanel", "VitalsPanel"]:
        if hud.find_child(panel_name, true, false) == null:
            push_error("Combat HUD tactical panel is missing: " + panel_name)
            quit(1)
            return

    var leaderboard := hud.find_child("ModeLeaderboard", true, false) as Label
    if leaderboard == null:
        push_error("Mode leaderboard label is missing")
        quit(1)
        return
    manager.mode = "free_for_all"
    manager.player_scores = {"alpha":3,"bravo":2}
    hud._update_mode_leaderboard()
    if not leaderboard.visible or not leaderboard.text.contains("alpha"):
        push_error("FFA leaderboard did not display individual player standings")
        quit(1)
        return
    for player_id in ["alpha", "bravo", "charlie", "delta"]:
        manager.record_player_elimination(player_id, "blue", "rifle", player_id == "delta")
    var kill_feed := hud.find_child("KillFeed", true, false) as Label
    if kill_feed == null or not kill_feed.text.contains("DELTA") or kill_feed.text.contains("ALPHA"):
        push_error("Combat kill feed must retain exactly the three latest eliminations")
        quit(1)
        return
    if not kill_feed.text.contains("HEADSHOT"):
        push_error("Combat kill feed did not show a confirmed headshot")
        quit(1)
        return
    manager.mode = "team_deathmatch"
    hud._update_mode_leaderboard()
    if leaderboard.visible:
        push_error("Individual leaderboard must be hidden in team modes")
        quit(1)
        return

    var movement_pad := hud.find_child("MovementPad", true, false) as GridContainer
    if movement_pad == null or movement_pad.get_child_count() != 9:
        push_error("Mobile movement pad is not arranged as a compact directional cluster")
        quit(1)
        return
    hud._set_movement_direction("up", true)
    hud._set_movement_direction("right", true)
    if player.move_input.distance_to(Vector2(1.0, -1.0).normalized()) > 0.001:
        push_error("Mobile movement pad did not combine simultaneous diagonal touch inputs")
        quit(1)
        return
    hud._set_movement_direction("up", false)
    if player.move_input.distance_to(Vector2.RIGHT) > 0.001:
        push_error("Releasing one touch direction incorrectly cancelled the other held direction")
        quit(1)
        return
    hud._set_movement_direction("right", false)
    if player.move_input != Vector2.ZERO:
        push_error("Mobile movement pad did not return to neutral after all touch directions were released")
        quit(1)
        return
    var screen_drag := InputEventScreenDrag.new()
    screen_drag.relative = Vector2(12.0, -5.0)
    player._unhandled_input(screen_drag)
    if player.look_delta.distance_to(Vector2(7.8, -3.25)) > 0.001:
        push_error("Mobile touch-drag look input was not scaled and accumulated")
        quit(1)
        return
    player.look_delta = Vector2.ZERO

    if not bool(player.weapon.call("equip_attachment_id", "optic_sniper_8x")):
        push_error("Could not install 8x optic for ADS integration test")
        quit(1)
        return
    var aim_control := hud.find_child("AimButton", true, false) as Button
    aim_control.pressed.emit()
    await create_timer(0.2).timeout
    var installed_zoom := float(player.weapon.get("attachment_modifiers").get("zoom_fov", 0.0))
    print("ADS regression debug: ads=%s camera_fov=%.2f weapon_fov=%.2f installed=%s" % [str(player.ads), player.camera.fov, float(player.weapon.camera.fov), str(player.weapon.get("equipped_attachments"))])
    if not player.ads:
        push_error("Mobile ADS button did not toggle PlayerController.ads")
        quit(1)
        return
    if absf(player.camera.fov - 12.0) > 0.1 or absf(float(player.weapon.camera.fov) - 12.0) > 0.1 or absf(installed_zoom - 12.0) > 0.1:
        push_error("Mobile ADS did not apply installed 8x optic zoom to both camera references: camera_fov=%.2f weapon_fov=%.2f attachment_zoom=%.2f" % [player.camera.fov, float(player.weapon.camera.fov), installed_zoom])
        quit(1)
        return
    aim_control.pressed.emit()
    await create_timer(0.2).timeout
    if player.ads:
        push_error("Mobile ADS toggle did not release zoom")
        quit(1)
        return
    player.weapon.call("clear_attachment_slot", "optic")
    var reload_control := hud.find_child("ReloadButton", true, false) as Button
    player.weapon.set("ammo", 5)
    reload_control.pressed.emit()
    await process_frame
    if not bool(player.weapon.get("reloading")):
        push_error("Mobile reload control did not start a combat reload")
        quit(1)
        return

    var crosshair: Node = hud.find_child("CrosshairWidget", true, false)
    if crosshair == null:
        push_error("Configurable combat crosshair is missing")
        quit(1)
        return
    var crosshair_config := ConfigFile.new()
    crosshair_config.set_value("crosshair", "color", "#f3a544")
    crosshair_config.set_value("crosshair", "size", 19)
    crosshair_config.set_value("crosshair", "thickness", 3)
    crosshair_config.set_value("crosshair", "dot", false)
    crosshair_config.set_value("crosshair", "dynamic", true)
    crosshair_config.save("user://settings.cfg")
    hud.apply_crosshair_settings()
    if crosshair.get("crosshair_color") != Color("#f3a544") or int(crosshair.get("crosshair_size")) != 19 or bool(crosshair.get("dot_enabled")):
        push_error("Saved crosshair customization was not applied to combat HUD")
        quit(1)
        return

    hud.set_hud_layout_edit_mode(true)
    if hud.layout_handles.size() < 8:
        push_error("HUD layout editor did not expose movable mobile controls")
        quit(1)
        return
    var fire_before := fire_control.offset_left
    var drag_start := InputEventMouseButton.new()
    drag_start.button_index = MOUSE_BUTTON_LEFT
    drag_start.pressed = true
    hud._on_layout_handle_input(drag_start, fire_control)
    var drag_move := InputEventMouseMotion.new()
    drag_move.relative = Vector2(24.0, 12.0)
    hud._on_layout_handle_input(drag_move, fire_control)
    var drag_end := InputEventMouseButton.new()
    drag_end.button_index = MOUSE_BUTTON_LEFT
    drag_end.pressed = false
    hud._on_layout_handle_input(drag_end, fire_control)
    if is_equal_approx(fire_control.offset_left, fire_before):
        push_error("HUD layout editor did not move the fire control")
        quit(1)
        return
    var layout_config := ConfigFile.new()
    if layout_config.load("user://settings.cfg") != OK or not layout_config.has_section_key("hud_layout", "FireButton"):
        push_error("HUD editor did not persist the custom fire-button position")
        quit(1)
        return
    hud.set_hud_layout_edit_mode(false)

    var game_state := root.get_node_or_null("BlackTideGameState")
    if is_instance_valid(game_state):
        game_state.call("set_equipped_loadout", {"throwable":"M67-T"})
    player.set_meta("selected_grenade_count", 2)
    hud._throw_grenade()
    if grenade_arsenal.active_projectiles.size() != 1 or int(player.get_meta("selected_grenade_count", 0)) != 1:
        push_error("Selected kit grenade was not thrown or its inventory count was not consumed")
        quit(1)
        return
    hud._detonate_c4()

    hud.fire_held = true
    hud._set_movement_direction("up", true)
    hud._notification(Node.NOTIFICATION_APPLICATION_FOCUS_OUT)
    if hud.fire_held or player.move_input != Vector2.ZERO:
        push_error("Mobile fire and movement inputs must release when the app loses focus")
        quit(1)
        return

    hud._open_operations()
    await process_frame
    if not is_instance_valid(hud.operations_dialog):
        push_error("Secondary operations menu did not open")
        quit(1)
        return
    var operations_grid := hud.operations_dialog.find_child("OperationsGrid", true, false) as GridContainer
    if operations_grid == null or operations_grid.get_child_count() < 16:
        push_error("Secondary actions are not available in the operations menu")
        quit(1)
        return
    var operation_titles := PackedStringArray()
    for operation in operations_grid.get_children():
        if operation is Button:
            operation_titles.append((operation as Button).text)
    if not operation_titles.has("ДЕТОНИРОВАТЬ C4") or not operation_titles.has("БОЕВЫЕ СЕРИИ"):
        push_error("C4 remote detonation or killstreak access is missing from mobile operations")
        quit(1)
        return
    hud._open_killstreaks()
    await process_frame
    if not is_instance_valid(hud.operations_dialog) or hud.operations_dialog.title != "ВЫБОР 3 БОЕВЫХ СЕРИЙ":
        push_error("Killstreak selection screen could not be opened from mobile operations")
        quit(1)
        return

    print("BLACK TIDE MOBILE BATTLE HUD TESTS PASSED")
    game_root.queue_free()
    await process_frame
    quit(0)
