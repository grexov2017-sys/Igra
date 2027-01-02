extends SceneTree

const Lobby = preload("res://scripts/ui/Lobby3D.gd")

func _initialize() -> void:
    call_deferred("_run")

func _run() -> void:
    var game_root := Node3D.new()
    game_root.name = "BlackTide"
    root.add_child(game_root)

    var lobby := Lobby.new()
    lobby.name = "Lobby3D"
    game_root.add_child(lobby)
    await process_frame
    await process_frame

    var viewport := lobby.find_child("LobbyViewport", true, false) as SubViewport
    if viewport == null:
        push_error("Lobby viewport is missing")
        quit(1)
        return
    var authored_hangar_nodes := [
        "HangarRearWall", "HangarGateLintel", "HangarSlidingDoor_1",
        "ExteriorFjordWater", "PortCraneTower_02", "LandingLaneMark_1_04",
        "SupplyCrate_1_2_1", "BLACK_TIDE_ReconDroneCore",
        "OperationsDisplayGlass_01", "HangarSuspendedLight_02"
    ]
    for node_name in authored_hangar_nodes:
        if lobby.find_child(node_name, true, false) == null:
            push_error("Authored BLACK TIDE hangar is missing connected scene element: " + node_name)
            quit(1)
            return
    var hangar_stage := lobby.find_child("BLACK_TIDE_Operator_Stage", true, false) as Node3D
    if hangar_stage == null or hangar_stage.get_child_count() < 100:
        push_error("BLACK TIDE hangar set dressing did not instantiate its full authored scene")
        quit(1)
        return
    if viewport.get_camera_3d() == null:
        push_error("Lobby viewport has no active camera")
        quit(1)
        return

    var key_light := lobby.find_child("KeyLight", true, false) as SpotLight3D
    var rim_light := lobby.find_child("RimLight", true, false) as SpotLight3D
    var warm_rim_light := lobby.find_child("WarmRimLight", true, false) as SpotLight3D
    var face_key := lobby.find_child("FaceKeyLight", true, false) as OmniLight3D
    var world_environment := viewport.get_node_or_null("LobbyWorldEnvironment") as WorldEnvironment
    if world_environment == null or world_environment.environment == null:
        push_error("Lobby viewport is missing its named WorldEnvironment or Environment resource")
        quit(1)
        return
    var lobby_environment: Environment = world_environment.environment
    if key_light == null or key_light.light_energy <= 0.0:
        push_error("Lobby key light is missing or disabled")
        quit(1)
        return
    if rim_light == null or rim_light.light_energy <= 0.0:
        push_error("Lobby cyan rim light is missing or disabled")
        quit(1)
        return
    if warm_rim_light == null or warm_rim_light.light_energy <= 0.0 or warm_rim_light.light_color.r <= warm_rim_light.light_color.b:
        push_error("Lobby operator is missing its warm amber silhouette rim light")
        quit(1)
        return
    if face_key == null or face_key.light_energy <= 0.0:
        push_error("Warm operator face key light is missing or disabled")
        quit(1)
        return
    if lobby_environment == null or lobby_environment.tonemap_mode != Environment.TONE_MAPPER_ACES:
        push_error("Cinematic lobby must use ACES tone mapping on its SubViewport World3D")
        quit(1)
        return
    if not lobby_environment.fog_enabled or not lobby_environment.glow_enabled:
        push_error("BLACK TIDE hangar must keep its authored fog and emissive glow atmosphere")
        quit(1)
        return
    if lobby_environment.fog_density <= 0.0 or lobby_environment.glow_intensity <= 0.0:
        push_error("BLACK TIDE hangar fog and glow must have non-zero visual intensity")
        quit(1)
        return

    var operator := lobby.find_child("LobbyOperatorCustomizer", true, false) as Node3D
    if operator == null:
        push_error("3D operator is missing from the lobby")
        quit(1)
        return
    var weapon_mount := lobby.find_child("LobbyWeaponMount", true, false) as BoneAttachment3D
    if weapon_mount == null or weapon_mount.bone_name != "right_hand" or lobby.lobby_weapon == null or lobby.lobby_weapon.get_parent() != weapon_mount:
        push_error("Lobby weapon must be mounted to the operator's animated right-hand bone")
        quit(1)
        return
    if absf(wrapf(operator.rotation.y - PI, -PI, PI)) > 0.1:
        push_error("Operator is not facing the lobby camera")
        quit(1)
        return

    var battle_button := lobby.find_child("BattleButton", true, false) as Button
    var operator_card := lobby.find_child("OperatorCard", true, false) as PanelContainer
    if battle_button == null or operator_card == null:
        push_error("Primary lobby controls are incomplete")
        quit(1)
        return
    if lobby.find_child("LoadoutSlot_rifle", true, false) == null or lobby.find_child("LoadoutSlot_pistol", true, false) == null or lobby.find_child("LoadoutSlot_grenade", true, false) == null or lobby.find_child("LoadoutSlot_blade", true, false) == null:
        push_error("Loadout hub must expose all four primary equipment slots")
        quit(1)
        return
    if lobby.find_child("RightLoadoutPanel", true, false) == null:
        push_error("Loadout hub is missing its right-side gear and utility column")
        quit(1)
        return
    var mode_screen := lobby.find_child("BattleModeSelection", true, false) as Control
    if mode_screen == null or lobby.mode_cards.size() != 8 or lobby.map_cards.size() != 21 or mode_screen.visible:
        push_error("Battle mode selector must contain eight modes and all 21 maps, and start hidden")
        quit(1)
        return
    var mode_card_text := ""
    for mode_card in lobby.mode_cards:
        mode_card_text += mode_card.text + "\n"
    if not mode_card_text.contains("НА НОЖАХ") or not mode_card_text.contains("ЭВАКУАЦИЯ ШЛЮЗ"):
        push_error("Battle selector is missing the implemented Knife Fight or Shlyuz Extraction mode")
        quit(1)
        return
    var map_intel := lobby.find_child("SelectedMapIntel", true, false) as Label
    var legacy_brief_panel := lobby.find_child("MissionIntelCard", true, false) as Control
    if map_intel == null or map_intel.text.is_empty() or legacy_brief_panel == null or legacy_brief_panel.visible:
        push_error("Mission intelligence must live in the dedicated mode selector, not overlap the loadout hub")
        quit(1)
        return
    battle_button.pressed.emit()
    await process_frame
    if not mode_screen.visible:
        push_error("Play button did not open the exclusive battle mode selector")
        quit(1)
        return
    var mode_back := mode_screen.find_child("BACK", true, false) as Button
    if mode_back != null:
        mode_back.pressed.emit()
    else:
        var back_buttons := mode_screen.find_children("*", "Button", true, false)
        if back_buttons.is_empty():
            push_error("Battle mode selector has no return control")
            quit(1)
            return
        (back_buttons[0] as Button).pressed.emit()
    await process_frame
    if mode_screen.visible:
        push_error("Back control did not close the battle mode selector")
        quit(1)
        return
    if operator_card.get_child_count() == 0 or lobby.find_child("BottomNavigation", true, false) != null:
        push_error("Edge-aligned compact navigation is missing or legacy bottom navigation remains")
        quit(1)
        return
    if lobby.find_child("MapPicker", true, false) != null:
        push_error("Legacy oversized map picker remains in the operator column")
        quit(1)
        return
        quit(1)
        return
    if lobby.find_child("PlayerIdentityCard", true, false) == null:
        push_error("Lobby player identity and progression card is missing")
        quit(1)
        return
    if lobby.find_child("MissionIntelCard", true, false) == null:
        push_error("Lobby mission briefing panel is missing")
        quit(1)
        return
    var map_brief := lobby.find_child("MissionMapTacticalBrief",true,false) as Label
    if map_brief == null or map_brief.text.is_empty() or not map_brief.text.contains("МАРШРУТ"):
        push_error("Operations center is missing map-specific route and threat intelligence")
        quit(1)
        return
    var location_map_button := lobby.find_child("LocationMapButton", true, false) as Button
    var map_dialog := lobby.find_child("LocationTacticalMapDialog", true, false) as AcceptDialog
    var map_canvas := lobby.find_child("SelectedLocationTacticalMap", true, false) as Control
    if location_map_button == null or map_dialog == null or map_canvas == null:
        push_error("Location map must be opened from the location row and have its own tactical layout")
        quit(1)
        return
    if map_dialog.visible:
        push_error("Location tactical map must remain hidden until the location-row map button is pressed")
        quit(1)
        return
    var primary_navigation := lobby.find_child("PrimaryNavigation", true, false) as GridContainer
    var settings_navigation := lobby.find_child("Navigation_settings", true, false) as Button
    if lobby.find_child("Navigation_equipment", true, false) == null or primary_navigation == null or settings_navigation == null or settings_navigation.get_parent() == primary_navigation:
        push_error("Operator navigation must keep Settings outside the six primary navigation actions")
        quit(1)
        return
    lobby.selected_map_id = "bunker"
    lobby._refresh_map_preview()
    if str(map_canvas.get("map_id")) != "bunker":
        push_error("Tactical map preview did not switch to the selected location")
        quit(1)
        return
    location_map_button.pressed.emit()
    await process_frame
    if not map_dialog.visible:
        push_error("Location map button did not open the selected location's tactical map")
        quit(1)
        return
    map_dialog.hide()
    lobby.selected_map_id = "harbor"
    lobby._refresh_map_preview()
    if lobby.battle_hint_label == null:
        push_error("Lobby squad readiness status is not connected")
        quit(1)
        return
    if lobby.selected_map_id != "harbor" or lobby.selected_mode != "team_deathmatch":
        push_error("First-play defaults must use a fast arena and an accessible team mode")
        quit(1)
        return
    lobby.set_network_status(false)
    if not str(lobby.network_status_label.text).contains("OFFLINE"):
        push_error("Offline status is not shown truthfully")
        quit(1)
        return
    lobby.set_network_status(true)
    if not str(lobby.network_status_label.text).contains("ONLINE"):
        push_error("Online status indicator did not update")
        quit(1)
        return
    lobby.set_network_status(false)
    var primary_style := battle_button.get_theme_stylebox("normal") as StyleBoxFlat
    if primary_style == null or primary_style.bg_color == Color("#777777"):
        push_error("Primary battle action has no branded high-contrast style")
        quit(1)
        return

    var original_weapon_index: int = lobby.weapon_index
    lobby._cycle_loadout("weapon")
    if lobby.weapon_index == original_weapon_index and lobby.weapons.size() > 1:
        push_error("Lobby weapon selector does not respond")
        quit(1)
        return
    lobby._focus_gear("vest")
    if lobby.inspection_mode != "armor" or lobby.camera_tween == null:
        push_error("Armor selection did not activate the close-up 3D inspection camera")
        quit(1)
        return
    lobby._focus_gear("glove")
    if lobby.inspection_mode != "gloves" or lobby.camera_focus_target == Vector3.ZERO:
        push_error("Glove selection did not focus the operator's articulated hands")
        quit(1)
        return
    lobby._focus_gear("full")
    if lobby.inspection_mode != "full":
        push_error("Full-body operator camera reset is unavailable")
        quit(1)
        return

    print("BLACK TIDE CINEMATIC LOBBY VISUAL STRUCTURE TESTS PASSED")
    game_root.queue_free()
    await process_frame
    quit(0)
