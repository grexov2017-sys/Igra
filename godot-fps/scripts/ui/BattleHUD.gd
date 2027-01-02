extends CanvasLayer
class_name BlackTideHUD

class BlackTideCrosshairWidget extends Control:
    var crosshair_color := Color("#35d9ff")
    var crosshair_size := 12.0
    var crosshair_thickness := 2.0
    var dot_enabled := true
    var dynamic_enabled := true
    var dynamic_gap_bonus := 0.0

    func _draw() -> void:
        var center := size * 0.5
        var gap := maxf(3.0, crosshair_size * 0.48) + (dynamic_gap_bonus if dynamic_enabled else 0.0)
        var reach := maxf(gap + 3.0, crosshair_size)
        var line_width := maxf(1.0, crosshair_thickness)
        draw_line(center + Vector2(-reach, 0), center + Vector2(-gap, 0), crosshair_color, line_width, true)
        draw_line(center + Vector2(gap, 0), center + Vector2(reach, 0), crosshair_color, line_width, true)
        draw_line(center + Vector2(0, -reach), center + Vector2(0, -gap), crosshair_color, line_width, true)
        draw_line(center + Vector2(0, gap), center + Vector2(0, reach), crosshair_color, line_width, true)
        if dot_enabled:
            draw_circle(center, maxf(1.0, line_width), crosshair_color)

signal replay_requested
const ThemeHelper = preload("res://scripts/ui/ThemeHelper.gd")
const WeaponCatalogScript = preload("res://scripts/weapons/WeaponCatalog.gd")
const InspectorScript = preload("res://scripts/weapons/WeaponInspector3D.gd")
const SettingsScript = preload("res://scripts/ui/SettingsMenu.gd")
const MasteryMenuScript = preload("res://scripts/ui/MasteryMenu.gd")
const GloryMenuScript = preload("res://scripts/ui/GloryRoadMenu.gd")
const IconAtlas = preload("res://scripts/ui/IconAtlasGenerator.gd")
const Economy = preload("res://scripts/core/EconomyBalance.gd")
const StreakDefinitions = preload("res://scripts/core/KillstreakSystem.gd")
var player: BlackTidePlayer
var manager: BlackTideMatch
var store: BlackTideStore
var vehicles: BlackTideVehicleManager
var ammo_label: Label
var health_label: Label
var hp_bar: ProgressBar
var armor_bar: ProgressBar
var score_label: Label
var message: Label
var wallet: Label
var speed_label: Label
var leaderboard_label: Label
var kill_feed_label: Label
var kill_feed_entries: Array[String] = []
var vehicle_controls: HBoxContainer
var operations_dialog: AcceptDialog
var gps: BlackTideGPS
var gas=0.0
var steer=0.0
var braking=false
var horn=false
var movement_directions := {"up":false,"down":false,"left":false,"right":false}
var fire_held := false
var inspector: Control
var weapon_picker: OptionButton
var settings_menu: CanvasLayer
var mastery_menu: CanvasLayer
var glory_menu: CanvasLayer
var extraction_panel: PanelContainer
var extraction_loot_label: Label
var extraction_zone_label: Label
var extraction_hold_bar: ProgressBar
var knife_mode_label: Label
var post_match_panel: PanelContainer
var match_reward_credits := 0
var match_reward_xp := 0
var combat_hud_active := false
var match_stats_baseline: Dictionary = {}
var crosshair_widget: BlackTideCrosshairWidget
var layout_edit_mode := false
var layout_handles: Dictionary = {}
var layout_drag_target: Control
func setup(p: BlackTidePlayer,m: BlackTideMatch,s: BlackTideStore,v: BlackTideVehicleManager) -> void:
    player=p
    manager=m
    var progression_at_start := get_node_or_null("/root/BlackTide/ProgressionSystem")
    if is_instance_valid(progression_at_start):
        match_stats_baseline = (progression_at_start.get("stats") as Dictionary).duplicate(true)
    store=s
    vehicles=v
    _build()
    ThemeHelper.apply_to_screen(self)
    player.weapon.connect("ammo_changed",_ammo)
    manager.score_changed.connect(_score)
    if manager.has_signal("elimination_feed"):
        manager.elimination_feed.connect(_add_kill_feed_entry)
    manager.time_changed.connect(func(_seconds): _score(manager.rounds_a if manager.mode=="demolition" else manager.team_a,manager.rounds_b if manager.mode=="demolition" else manager.team_b))
    manager.bomb_state_changed.connect(func(state,seconds): message.text="BOMB "+state.to_upper()+" "+str(seconds))
    manager.match_finished.connect(_on_match_finished)
    manager.loot_inventory_changed.connect(_on_loot_inventory_changed)
    manager.extraction_state_changed.connect(_on_extraction_state_changed)
    var streak_system := get_node_or_null("/root/BlackTide/KillstreakSystem")
    if streak_system:
        streak_system.tactical_scan.connect(func(positions: Array[Vector3]): gps.set_enemy_positions(positions))
        streak_system.streak_activated.connect(func(_kind: String, text: String): message.text = text)
    var radio=get_node_or_null("/root/BlackTide/RadioVoiceManager")
    if radio: radio.callout.connect(func(t): message.text=t)
func _build() -> void:
    _add_hud_panel("ScorePanel", Vector2(0.33, 0.012), Vector2(0.67, 0.105), Color(0.018, 0.045, 0.065, 0.72))
    _add_hud_panel("WalletPanel", Vector2(0.015, 0.012), Vector2(0.245, 0.082), Color(0.018, 0.045, 0.065, 0.72))
    _add_hud_panel("AmmoPanel", Vector2(0.79, 0.105), Vector2(0.985, 0.205), Color(0.018, 0.045, 0.065, 0.72))
    _add_hud_panel("VitalsPanel", Vector2(0.015, 0.555), Vector2(0.255, 0.685), Color(0.018, 0.045, 0.065, 0.78))
    extraction_panel = PanelContainer.new()
    extraction_panel.name = "ExtractionHUD"
    extraction_panel.anchor_left = 0.30
    extraction_panel.anchor_right = 0.70
    extraction_panel.anchor_top = 0.72
    extraction_panel.anchor_bottom = 0.88
    extraction_panel.visible = false
    add_child(extraction_panel)
    var extraction_box := VBoxContainer.new()
    extraction_box.add_theme_constant_override("separation", 5)
    extraction_panel.add_child(extraction_box)
    extraction_loot_label = Label.new()
    extraction_loot_label.name = "ExtractionLoot"
    extraction_loot_label.text = "ДОБЫЧА / 0 ПРЕДМЕТОВ / 0 CR"
    extraction_box.add_child(extraction_loot_label)
    extraction_zone_label = Label.new()
    extraction_zone_label.name = "ExtractionZoneDistance"
    extraction_zone_label.text = "ЗОНА ЭВАКУАЦИИ / — м"
    extraction_box.add_child(extraction_zone_label)
    extraction_hold_bar = ProgressBar.new()
    extraction_hold_bar.name = "ExtractionHoldProgress"
    extraction_hold_bar.max_value = 10.0
    extraction_hold_bar.custom_minimum_size.y = 25
    extraction_hold_bar.show_percentage = false
    extraction_box.add_child(extraction_hold_bar)
    knife_mode_label = Label.new()
    knife_mode_label.name = "KnifeFightStatus"
    knife_mode_label.anchor_left = 0.73
    knife_mode_label.anchor_right = 0.985
    knife_mode_label.anchor_top = 0.12
    knife_mode_label.anchor_bottom = 0.205
    knife_mode_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
    knife_mode_label.add_theme_font_size_override("font_size", 21)
    knife_mode_label.add_theme_color_override("font_color", Color("#f3a544"))
    knife_mode_label.visible = false
    add_child(knife_mode_label)

    score_label = Label.new()
    score_label.name = "MatchScore"
    score_label.anchor_left = 0.34
    score_label.anchor_right = 0.66
    score_label.anchor_top = 0.025
    score_label.anchor_bottom = 0.09
    score_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
    score_label.add_theme_font_size_override("font_size", 23)
    score_label.add_theme_color_override("font_color", Color("#edf5f7"))
    add_child(score_label)

    ammo_label = Label.new()
    ammo_label.name = "AmmoCounter"
    ammo_label.anchor_left = 0.80
    ammo_label.anchor_right = 0.98
    ammo_label.anchor_top = 0.12
    ammo_label.anchor_bottom = 0.19
    ammo_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
    ammo_label.add_theme_font_size_override("font_size", 24)
    ammo_label.add_theme_color_override("font_color", Color("#f3a544"))
    add_child(ammo_label)

    health_label = Label.new()
    health_label.name = "HealthArmor"
    health_label.anchor_left = 0.03
    health_label.anchor_right = 0.24
    health_label.anchor_top = 0.565
    health_label.anchor_bottom = 0.605
    health_label.add_theme_font_size_override("font_size", 13)
    health_label.add_theme_color_override("font_color", Color("#edf5f7"))
    add_child(health_label)
    hp_bar = _make_vitals_bar("HealthBar", Vector2(0.03, 0.615), Vector2(0.235, 0.64), Color("#25c7d9"))
    armor_bar = _make_vitals_bar("ArmorBar", Vector2(0.03, 0.65), Vector2(0.235, 0.675), Color("#f3a544"))

    wallet = Label.new()
    wallet.anchor_left = 0.02
    wallet.anchor_right = 0.24
    wallet.anchor_top = 0.025
    wallet.anchor_bottom = 0.075
    wallet.add_theme_font_size_override("font_size", 12)
    wallet.add_theme_color_override("font_color", Color("#9bb0bd"))
    add_child(wallet)

    message = Label.new()
    message.name = "CombatMessage"
    message.anchor_left = 0.30
    message.anchor_right = 0.70
    message.anchor_top = 0.11
    message.anchor_bottom = 0.17
    message.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
    message.add_theme_font_size_override("font_size", 15)
    message.add_theme_color_override("font_color", Color("#25c7d9"))
    add_child(message)

    _add_hud_panel("KillFeedPanel", Vector2(0.315, 0.175), Vector2(0.685, 0.345), Color(0.018, 0.045, 0.065, 0.62))
    kill_feed_label = Label.new()
    kill_feed_label.name = "KillFeed"
    kill_feed_label.anchor_left = 0.325
    kill_feed_label.anchor_right = 0.675
    kill_feed_label.anchor_top = 0.185
    kill_feed_label.anchor_bottom = 0.335
    kill_feed_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
    kill_feed_label.vertical_alignment = VERTICAL_ALIGNMENT_TOP
    kill_feed_label.add_theme_font_size_override("font_size", 12)
    kill_feed_label.add_theme_color_override("font_color", Color("#edf5f7"))
    kill_feed_label.text = "БОЕВАЯ ЛЕНТА  /  ОЖИДАНИЕ КОНТАКТА"
    add_child(kill_feed_label)

    speed_label = Label.new()
    speed_label.name = "SpeedLabel"
    speed_label.anchor_left = 0.40
    speed_label.anchor_right = 0.60
    speed_label.anchor_top = 0.91
    speed_label.anchor_bottom = 0.97
    speed_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
    speed_label.add_theme_font_size_override("font_size", 18)
    speed_label.add_theme_color_override("font_color", Color("#f3a544"))
    add_child(speed_label)

    leaderboard_label = Label.new()
    leaderboard_label.name = "ModeLeaderboard"
    leaderboard_label.anchor_left = 0.76
    leaderboard_label.anchor_right = 0.98
    leaderboard_label.anchor_top = 0.22
    leaderboard_label.anchor_bottom = 0.48
    leaderboard_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
    leaderboard_label.vertical_alignment = VERTICAL_ALIGNMENT_TOP
    leaderboard_label.add_theme_font_size_override("font_size", 13)
    leaderboard_label.add_theme_color_override("font_color", Color("#edf5f7"))
    leaderboard_label.visible = false
    add_child(leaderboard_label)

    var gps_button := _floating_button("MAP", func(): _toggle_gps(), 0.035, 0.40, Vector2(62, 46))
    gps_button.name = "GPSButton"
    var operations_button := _floating_button("OPS", func(): _open_operations(), 0.955, 0.25, Vector2(58, 46))
    operations_button.name = "OperationsButton"

    var movement_pad := GridContainer.new()
    movement_pad.name = "MovementPad"
    movement_pad.columns = 3
    movement_pad.anchor_left = 0.02
    movement_pad.anchor_right = 0.24
    movement_pad.anchor_top = 0.70
    movement_pad.anchor_bottom = 0.98
    movement_pad.add_theme_constant_override("h_separation", 5)
    movement_pad.add_theme_constant_override("v_separation", 5)
    add_child(movement_pad)
    _spacer(movement_pad, Vector2(58, 48))
    _hold_button(movement_pad, "▲", func(): _set_movement_direction("up", true), func(): _set_movement_direction("up", false))
    _spacer(movement_pad, Vector2(58, 48))
    _hold_button(movement_pad, "◀", func(): _set_movement_direction("left", true), func(): _set_movement_direction("left", false))
    _button(movement_pad, "●", func(): _clear_movement_directions())
    _hold_button(movement_pad, "▶", func(): _set_movement_direction("right", true), func(): _set_movement_direction("right", false))
    _spacer(movement_pad, Vector2(58, 48))
    _hold_button(movement_pad, "▼", func(): _set_movement_direction("down", true), func(): _set_movement_direction("down", false))
    _spacer(movement_pad, Vector2(58, 48))

    var fire_button := _floating_button("FIRE", Callable(), 0.91, 0.82, Vector2(68, 68), false)
    fire_button.name = "FireButton"
    fire_button.button_down.connect(_begin_fire)
    fire_button.button_up.connect(_end_fire)
    fire_button.add_theme_font_size_override("font_size", 16)
    var aim_button := _floating_button("ADS", Callable(), 0.80, 0.80, Vector2(68, 68), false)
    aim_button.name = "AimButton"
    aim_button.pressed.connect(_on_ads_button_pressed)
    var reload_button := _floating_button("↻", func(): player.reload(), 0.80, 0.92, Vector2(62, 62))
    reload_button.name = "ReloadButton"
    var jump_button := _floating_button("JUMP", func(): player.jump(), 0.92, 0.68, Vector2(62, 62))
    jump_button.name = "JumpButton"
    var crouch_button := _floating_button("CROUCH", func(): player.toggle_crouch(), 0.91, 0.96, Vector2(76, 48))
    crouch_button.name = "CrouchButton"
    var swap_button := _floating_button("SWAP", func(): player.weapon.call("toggle_weapon"), 0.72, 0.94, Vector2(68, 48))
    swap_button.name = "SwapWeaponButton"
    var grenade_button := _floating_button("GRENADE", func(): _throw_grenade(), 0.72, 0.80, Vector2(82, 58))
    grenade_button.name = "GrenadeButton"

    gps = BlackTideGPS.new()
    gps.name = "TacticalGPS"
    add_child(gps)
    gps.set_full_screen(false)
    gps.anchor_left = 0.02
    gps.anchor_right = 0.02
    gps.anchor_top = 0.13
    gps.anchor_bottom = 0.13
    gps.position = Vector2(0, 0)
    gps.size = Vector2(205, 164)
    gps.destination_selected.connect(func(_point): message.text = "GPS: МАРШРУТ ПОСТРОЕН")

    settings_menu = SettingsScript.new()
    settings_menu.name = "SettingsMenu"
    add_child(settings_menu)
    inspector = InspectorScript.new()
    inspector.name = "WeaponInspector3D"
    inspector.visible = false
    add_child(inspector)
    inspector.equip_requested.connect(_equip_inspected_weapon)
    inspector.upgrade_requested.connect(_upgrade_inspected_weapon)
    inspector.close_requested.connect(_close_arsenal)
    inspector.gear_inspection_requested.connect(_open_gear_inspection)
    weapon_picker = OptionButton.new()
    weapon_picker.anchor_left = 0.28
    weapon_picker.anchor_right = 0.72
    weapon_picker.anchor_top = 0.02
    weapon_picker.anchor_bottom = 0.09
    weapon_picker.visible = false
    add_child(weapon_picker)
    var catalog = WeaponCatalogScript.all()
    for item in catalog:
        weapon_picker.add_item(str(item.name))
        weapon_picker.set_item_metadata(weapon_picker.item_count - 1, str(item.id))
    weapon_picker.item_selected.connect(func(index): inspector.show_weapon(str(weapon_picker.get_item_metadata(index))))

    vehicle_controls = HBoxContainer.new()
    vehicle_controls.name = "VehicleControls"
    vehicle_controls.anchor_left = 0.43
    vehicle_controls.anchor_right = 0.98
    vehicle_controls.anchor_top = 0.69
    vehicle_controls.anchor_bottom = 0.82
    vehicle_controls.visible = false
    add_child(vehicle_controls)
    _hold_button(vehicle_controls, "ГАЗ", func(): gas = 1.0, func(): gas = 0.0)
    _hold_button(vehicle_controls, "ТОРМОЗ", func(): braking = true, func(): braking = false)
    _hold_button(vehicle_controls, "РУЛЬ ◀", func(): steer = -1.0, func(): steer = 0.0)
    _hold_button(vehicle_controls, "РУЛЬ ▶", func(): steer = 1.0, func(): steer = 0.0)
    _button(vehicle_controls, "СИГНАЛ", func(): horn = true)
    _create_crosshair_widget()
    _apply_saved_hud_layout()


func _create_crosshair_widget() -> void:
    crosshair_widget = BlackTideCrosshairWidget.new()
    crosshair_widget.name = "CrosshairWidget"
    crosshair_widget.anchor_left = 0.5
    crosshair_widget.anchor_right = 0.5
    crosshair_widget.anchor_top = 0.5
    crosshair_widget.anchor_bottom = 0.5
    crosshair_widget.offset_left = -24.0
    crosshair_widget.offset_right = 24.0
    crosshair_widget.offset_top = -24.0
    crosshair_widget.offset_bottom = 24.0
    crosshair_widget.mouse_filter = Control.MOUSE_FILTER_IGNORE
    add_child(crosshair_widget)
    apply_crosshair_settings()

func apply_crosshair_settings() -> void:
    if not is_instance_valid(crosshair_widget):
        return
    var config := ConfigFile.new()
    config.load("user://settings.cfg")
    crosshair_widget.crosshair_color = Color.from_string(str(config.get_value("crosshair", "color", "#35d9ff")), Color("#35d9ff"))
    crosshair_widget.crosshair_size = clampf(float(config.get_value("crosshair", "size", 12)), 4.0, 40.0)
    crosshair_widget.crosshair_thickness = clampf(float(config.get_value("crosshair", "thickness", 2)), 1.0, 8.0)
    crosshair_widget.dot_enabled = bool(config.get_value("crosshair", "dot", true))
    crosshair_widget.dynamic_enabled = bool(config.get_value("crosshair", "dynamic", true))
    crosshair_widget.queue_redraw()

func _apply_saved_hud_layout() -> void:
    var config := ConfigFile.new()
    if config.load("user://settings.cfg") != OK:
        return
    for node_name in ["MovementPad", "FireButton", "AimButton", "ReloadButton", "JumpButton", "CrouchButton", "SwapWeaponButton", "GrenadeButton", "GPSButton", "OperationsButton"]:
        var target := find_child(node_name, true, false) as Control
        var saved: Variant = config.get_value("hud_layout", node_name, [])
        if is_instance_valid(target) and saved is Array and saved.size() == 4:
            target.offset_left = float(saved[0])
            target.offset_top = float(saved[1])
            target.offset_right = float(saved[2])
            target.offset_bottom = float(saved[3])

func set_hud_layout_edit_mode(enabled: bool) -> void:
    layout_edit_mode = enabled
    process_mode = Node.PROCESS_MODE_ALWAYS if enabled else Node.PROCESS_MODE_INHERIT
    if not enabled:
        layout_drag_target = null
        for handle in layout_handles.values():
            if is_instance_valid(handle):
                (handle as Control).queue_free()
        layout_handles.clear()
        return
    for node_name in ["MovementPad", "FireButton", "AimButton", "ReloadButton", "JumpButton", "CrouchButton", "SwapWeaponButton", "GrenadeButton", "GPSButton", "OperationsButton"]:
        var target := find_child(node_name, true, false) as Control
        if not is_instance_valid(target) or layout_handles.has(node_name):
            continue
        var handle := Panel.new()
        handle.name = "HUDLayoutHandle_" + node_name
        handle.mouse_filter = Control.MOUSE_FILTER_STOP
        var style := StyleBoxFlat.new()
        style.bg_color = Color(0.08, 0.65, 0.75, 0.28)
        style.border_color = Color("#f3a544")
        style.set_border_width_all(2)
        handle.add_theme_stylebox_override("panel", style)
        var caption := Label.new()
        caption.text = "↕ " + node_name
        caption.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
        caption.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
        caption.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
        caption.add_theme_color_override("font_color", Color.WHITE)
        caption.add_theme_font_size_override("font_size", 11)
        handle.add_child(caption)
        add_child(handle)
        handle.gui_input.connect(_on_layout_handle_input.bind(target))
        layout_handles[node_name] = handle
        _sync_layout_handle(handle, target)

func _sync_layout_handle(handle: Control, target: Control) -> void:
    handle.anchor_left = target.anchor_left
    handle.anchor_top = target.anchor_top
    handle.anchor_right = target.anchor_right
    handle.anchor_bottom = target.anchor_bottom
    handle.offset_left = target.offset_left
    handle.offset_top = target.offset_top
    handle.offset_right = target.offset_right
    handle.offset_bottom = target.offset_bottom

func _on_layout_handle_input(event: InputEvent, target: Control) -> void:
    if event is InputEventScreenTouch:
        if event.pressed:
            layout_drag_target = target
        elif layout_drag_target == target:
            layout_drag_target = null
            _save_hud_layout()
    elif event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT:
        if event.pressed:
            layout_drag_target = target
        elif layout_drag_target == target:
            layout_drag_target = null
            _save_hud_layout()
    elif event is InputEventScreenDrag and layout_drag_target == target:
        _move_layout_target(target, event.relative)
        var handle := layout_handles.get(target.name) as Control
        if is_instance_valid(handle):
            _sync_layout_handle(handle, target)
    elif event is InputEventMouseMotion and layout_drag_target == target:
        target.position += event.relative
        var handle := layout_handles.get(target.name) as Control
        if is_instance_valid(handle):
            _sync_layout_handle(handle, target)

func _move_layout_target(target: Control, delta: Vector2) -> void:
    target.offset_left += delta.x
    target.offset_right += delta.x
    target.offset_top += delta.y
    target.offset_bottom += delta.y

func _save_hud_layout() -> void:
    var config := ConfigFile.new()
    config.load("user://settings.cfg")
    for node_name in ["MovementPad", "FireButton", "AimButton", "ReloadButton", "JumpButton", "CrouchButton", "SwapWeaponButton", "GrenadeButton", "GPSButton", "OperationsButton"]:
        var target := find_child(node_name, true, false) as Control
        if is_instance_valid(target):
            config.set_value("hud_layout", node_name, [target.offset_left, target.offset_top, target.offset_right, target.offset_bottom])
    config.save("user://settings.cfg")

func set_combat_hud_visible(active: bool) -> void:
    combat_hud_active = active
    # Menu screens reuse this CanvasLayer for the arsenal inspector and utility panels.
    # Only combat controls are toggled here; menu-owned panels remain available.
    for node_name in [
        "ScorePanel", "WalletPanel", "AmmoPanel", "VitalsPanel", "MatchScore",
        "AmmoCounter", "HealthArmor", "HealthBar", "ArmorBar", "CombatMessage",
        "KillFeedPanel", "KillFeed", "SpeedLabel", "ModeLeaderboard", "MovementPad",
        "FireButton", "AimButton", "ReloadButton", "JumpButton", "CrouchButton",
        "SwapWeaponButton", "GrenadeButton", "GPSButton", "TacticalGPS", "OperationsButton",
        "ExtractionHUD", "KnifeFightStatus", "CrosshairWidget"
    ]:
        var combat_node := find_child(node_name, true, false) as CanvasItem
        if combat_node != null:
            combat_node.visible = active
    if is_instance_valid(vehicle_controls):
        vehicle_controls.visible = active and vehicles != null and vehicles.is_driving()
    if active:
        _update_special_mode_hud()
    else:
        fire_held = false
        _clear_movement_directions()

func _add_hud_panel(panel_name: String, top_left: Vector2, bottom_right: Vector2, color: Color) -> void:
    var panel := Panel.new()
    panel.name = panel_name
    panel.anchor_left = top_left.x
    panel.anchor_top = top_left.y
    panel.anchor_right = bottom_right.x
    panel.anchor_bottom = bottom_right.y
    panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
    var style := StyleBoxFlat.new()
    style.bg_color = color
    style.border_color = Color(0.12, 0.55, 0.68, 0.62)
    style.set_border_width_all(1)
    style.set_corner_radius_all(10)
    panel.add_theme_stylebox_override("panel", style)
    add_child(panel)

func _make_vitals_bar(bar_name: String, top_left: Vector2, bottom_right: Vector2, fill: Color) -> ProgressBar:
    var bar := ProgressBar.new()
    bar.name = bar_name
    bar.anchor_left = top_left.x
    bar.anchor_top = top_left.y
    bar.anchor_right = bottom_right.x
    bar.anchor_bottom = bottom_right.y
    bar.min_value = 0
    bar.max_value = 100
    bar.value = 100
    bar.show_percentage = false
    var background := StyleBoxFlat.new()
    background.bg_color = Color(0.035, 0.07, 0.09, 0.95)
    background.set_corner_radius_all(4)
    var foreground := StyleBoxFlat.new()
    foreground.bg_color = fill
    foreground.set_corner_radius_all(4)
    bar.add_theme_stylebox_override("background", background)
    bar.add_theme_stylebox_override("fill", foreground)
    bar.mouse_filter = Control.MOUSE_FILTER_IGNORE
    add_child(bar)
    return bar

func _spacer(parent: GridContainer, dimensions: Vector2) -> void:
    var spacer := Control.new()
    spacer.custom_minimum_size = dimensions
    parent.add_child(spacer)

func _on_ads_button_pressed() -> void:
    if is_instance_valid(player):
        player.toggle_ads()

func _floating_button(caption: String, action: Callable, anchor_x: float, anchor_y: float, dimensions: Vector2, connect_pressed := true) -> Button:
    var button := Button.new()
    button.text = caption
    button.anchor_left = anchor_x
    button.anchor_right = anchor_x
    button.anchor_top = anchor_y
    button.anchor_bottom = anchor_y
    button.offset_left = -dimensions.x * 0.5
    button.offset_right = dimensions.x * 0.5
    button.offset_top = -dimensions.y * 0.5
    button.offset_bottom = dimensions.y * 0.5
    button.custom_minimum_size = dimensions
    button.expand_icon = true
    button.add_theme_constant_override("icon_max_width", 28)
    _style_button(button)
    if connect_pressed:
        button.pressed.connect(action)
    add_child(button)
    return button

func _notification(what: int) -> void:
    if what == NOTIFICATION_APPLICATION_FOCUS_OUT or what == NOTIFICATION_WM_WINDOW_FOCUS_OUT:
        fire_held = false
        _clear_movement_directions()

func _process(_delta: float) -> void:
    if is_instance_valid(crosshair_widget) and crosshair_widget.dynamic_enabled and is_instance_valid(player):
        crosshair_widget.dynamic_gap_bonus = clampf(Vector2(player.velocity.x, player.velocity.z).length() * 0.7 + (2.0 if fire_held else 0.0), 0.0, 9.0)
        crosshair_widget.queue_redraw()
    if fire_held and is_instance_valid(player) and is_instance_valid(player.weapon):
        if float(player.weapon.get("cooldown")) <= 0.0 and int(player.weapon.get("ammo")) > 0 and not bool(player.weapon.get("reloading")):
            player.fire()
    health_label.text = "VITALS  /  HP %d  •  ARM %d" % [int(player.health), int(player.armor)]
    hp_bar.value = clampf(float(player.health), 0.0, 100.0)
    armor_bar.value = clampf(float(player.armor), 0.0, 100.0)
    wallet.text="CREDITS %d  GOLD %d"%[store.credits,store.gold]
    speed_label.visible=vehicles.is_driving()
    speed_label.text="KM/H %03d"%int(vehicles.get_vehicle_speed())
    if is_instance_valid(vehicle_controls):
        vehicle_controls.visible = vehicles.is_driving()
    vehicles.set_controls(gas,steer,braking,horn)
    horn=false
    _update_mode_leaderboard()
    _update_special_mode_hud()

func _update_special_mode_hud() -> void:
    if not is_instance_valid(manager):
        return
    extraction_panel.visible = combat_hud_active and manager.mode == "shlyuz_extraction"
    knife_mode_label.visible = combat_hud_active and manager.mode == "knife_fight"
    ammo_label.visible = combat_hud_active and not knife_mode_label.visible
    var ammo_panel := get_node_or_null("AmmoPanel")
    if is_instance_valid(ammo_panel): ammo_panel.visible = combat_hud_active and not knife_mode_label.visible
    var reload_button := get_node_or_null("ReloadButton")
    var grenade_button := get_node_or_null("GrenadeButton")
    if manager.mode == "knife_fight":
        if is_instance_valid(reload_button): reload_button.visible = false
        if is_instance_valid(grenade_button): grenade_button.visible = false
        var standings: Array[Dictionary] = manager.get_player_standings()
        var leader_score := int(standings[0].get("score", 0)) if not standings.is_empty() else manager.team_a
        knife_mode_label.text = "НОЖ / ЛИДЕР %02d / 30" % leader_score
    elif manager.mode == "shlyuz_extraction":
        var inventory: Dictionary = manager.get_extraction_inventory("local_player")
        var carried: Array = inventory.get("items", [])
        extraction_loot_label.text = "ДОБЫЧА / %d ПРЕДМЕТОВ / %d CR" % [carried.size(), int(inventory.get("credits", 0))]
        var distance := player.global_position.distance_to(manager.extraction_zone_position) if is_instance_valid(player) else 0.0
        extraction_zone_label.text = "ЗОНА ЭВАКУАЦИИ / %d м" % roundi(distance)
        extraction_hold_bar.value = 10.0 - manager.extraction_hold_seconds if manager.extraction_active else 0.0
        if is_instance_valid(reload_button): reload_button.visible = combat_hud_active
        if is_instance_valid(grenade_button): grenade_button.visible = combat_hud_active
    else:
        if is_instance_valid(reload_button): reload_button.visible = combat_hud_active
        if is_instance_valid(grenade_button): grenade_button.visible = combat_hud_active

func _on_loot_inventory_changed(player_id: String, inventory: Dictionary) -> void:
    if player_id != "local_player":
        return
    var items: Array = inventory.get("items", [])
    extraction_loot_label.text = "ДОБЫЧА / %d ПРЕДМЕТОВ / %d CR" % [items.size(), int(inventory.get("credits",0))]
    message.text = "ДОБЫЧА ПОДОБРАНА +%d CR / ПРЕДМЕТОВ: %d" % [int(inventory.get("credits",0)), items.size()]
    var audio := get_node_or_null("/root/BlackTide/AudioManager")
    if is_instance_valid(audio): audio.call("play_ui_tone", 620.0, 0.11)

func _on_extraction_state_changed(state: String, seconds_left: int) -> void:
    if state == "holding":
        message.text = "УДЕРЖИВАЙТЕ ЗОНУ / %02d СЕК" % seconds_left
        extraction_hold_bar.value = 10.0 - float(seconds_left)
    elif state == "interrupted":
        message.text = "ЭВАКУАЦИЯ ПРЕРВАНА"
        extraction_hold_bar.value = 0.0
    elif state == "complete":
        message.text = "ВЕРТОЛЁТ УСПЕШНО ЭВАКУИРОВАЛ ГРУЗ"
        extraction_hold_bar.value = 10.0

func _add_kill_feed_entry(killer_id: String, team: String, weapon_class: String, headshot: bool) -> void:
    var killer := "ВЫ" if killer_id == "local_player" else killer_id.left(12).to_upper()
    var side := "BLUE" if team == "blue" else "RED"
    var result := "HEADSHOT" if headshot else "ELIMINATION"
    kill_feed_entries.push_front("%s  /  %s  /  %s  /  %s" % [killer, weapon_class.to_upper(), result, side])
    while kill_feed_entries.size() > 3:
        kill_feed_entries.pop_back()
    kill_feed_label.text = "БОЕВАЯ ЛЕНТА\n" + "\n".join(kill_feed_entries)

func _update_mode_leaderboard() -> void:
    if not is_instance_valid(leaderboard_label) or not is_instance_valid(manager):
        return
    if manager.mode not in ["free_for_all","arms_race"]:
        leaderboard_label.visible = false
        return
    var standings: Array[Dictionary] = manager.get_player_standings()
    leaderboard_label.visible = true
    leaderboard_label.text = "АРЕНА\n"
    var shown := mini(5,standings.size())
    for index in range(shown):
        var entry: Dictionary = standings[index]
        var title := str(entry.get("player_id","")).left(12)
        var value := str(entry.get("score",0))
        leaderboard_label.text += "%d. %s  %s\n" % [index+1,title,value]

func _begin_fire() -> void:
    if fire_held:
        return
    fire_held = true
    if is_instance_valid(player):
        player.fire()

func _end_fire() -> void:
    fire_held = false

func _hold_button(parent: Container, label: String, down: Callable, up: Callable) -> Button:
    var button := Button.new()
    button.text = label
    button.custom_minimum_size = Vector2(58, 48)
    button.expand_icon = true
    button.add_theme_constant_override("icon_max_width", 28)
    _style_button(button)
    button.button_down.connect(down)
    button.button_up.connect(up)
    parent.add_child(button)
    return button

func _set_movement_direction(direction: String, pressed: bool) -> void:
    if not movement_directions.has(direction):
        return
    movement_directions[direction] = pressed
    var x := float(movement_directions["right"]) - float(movement_directions["left"])
    var y := float(movement_directions["down"]) - float(movement_directions["up"])
    player.move_input = Vector2(x, y).normalized()

func _clear_movement_directions() -> void:
    for direction in movement_directions:
        movement_directions[direction] = false
    player.move_input = Vector2.ZERO

func _button(parent: Container, label: String, action: Callable) -> Button:
    var button := Button.new()
    button.text = label
    button.pressed.connect(_play_tactical_ui_audio)
    button.custom_minimum_size = Vector2(58, 48)
    _style_button(button)
    button.pressed.connect(action)
    parent.add_child(button)
    return button
func _throw_grenade() -> void:
    var match_rules := get_node_or_null("/root/BlackTide/GameManager")
    if is_instance_valid(match_rules) and not bool(match_rules.call("can_use_grenades")):
        message.text = "GRENADES DISABLED"
        return
    var remaining := int(player.get_meta("selected_grenade_count", 2))
    if remaining <= 0:
        message.text = "NO GRENADES LEFT"
        return
    var arsenal := get_node_or_null("/root/BlackTide/GrenadeArsenal")
    if is_instance_valid(arsenal):
        var game_state := get_node_or_null("/root/BlackTideGameState")
        var loadout: Dictionary = game_state.get("equipped_loadout") if is_instance_valid(game_state) else {}
        var grenade_id := str(loadout.get("throwable", "M67-T"))
        var projectile: Variant = arsenal.call("throw_item", grenade_id, player.camera.global_position, -player.camera.global_transform.basis.z, 13.0)
        if projectile is Node3D:
            player.set_meta("selected_grenade_count", remaining - 1)
            message.text = "GRENADE OUT  /  %s  /  %d LEFT" % [grenade_id, remaining - 1]
func _detonate_c4() -> void:
    var arsenal=get_node_or_null("/root/BlackTide/GrenadeArsenal")
    if arsenal:
        arsenal.detonate_c4()
        message.text="C4 DETONATED"

func _toggle_gps() -> void:
    if is_instance_valid(gps):
        gps.set_full_screen(not gps.full_screen)

func _interact_bomb() -> void:
    message.text = manager.interact_bomb()

func _open_operations() -> void:
    if is_instance_valid(operations_dialog):
        operations_dialog.queue_free()
    operations_dialog = AcceptDialog.new()
    operations_dialog.title = "ОПЕРАЦИОННОЕ МЕНЮ"
    operations_dialog.dialog_text = "Дополнительные действия"
    operations_dialog.min_size = Vector2i(620, 560)
    var grid := GridContainer.new()
    grid.name = "OperationsGrid"
    grid.columns = 2
    grid.custom_minimum_size = Vector2(570, 470)
    grid.add_theme_constant_override("h_separation", 8)
    grid.add_theme_constant_override("v_separation", 8)
    operations_dialog.add_child(grid)
    _add_operation_action(grid, "СМЕНИТЬ ТОЧКУ A / B", Callable(self, "_select_site"))
    _add_operation_action(grid, "УСТАНОВИТЬ / ОБЕЗВРЕДИТЬ", Callable(self, "_interact_bomb"))
    _add_operation_action(grid, "СЕСТЬ / ВЫЙТИ ИЗ ТРАНСПОРТА", Callable(self, "_vehicle"))
    _add_operation_action(grid, "GPS / МАРШРУТ", Callable(self, "_toggle_gps"))
    _add_operation_action(grid, "СМЕНИТЬ ЯЗЫК RU / EN", Callable(self, "_language"))
    _add_operation_action(grid, "ОТКРЫТЬ КЕЙС", Callable(self, "_case"))
    _add_operation_action(grid, "ДЕТОНИРОВАТЬ C4", Callable(self, "_detonate_c4"))
    _add_operation_action(grid, "ОБЫСКАТЬ ЯЩИК", Callable(self, "_search_raid_loot"))
    _add_operation_action(grid, "ЭВАКУАЦИЯ", Callable(self, "_begin_raid_extraction"))
    _add_operation_action(grid, "БОЕВОЙ ПРОПУСК", Callable(self, "_open_battle_pass"))
    _add_operation_action(grid, "ОСМОТР ОРУЖИЯ", Callable(self, "_inspect_weapon"))
    _add_operation_action(grid, "БОЕВЫЕ СЕРИИ", Callable(self, "_open_killstreaks"))
    _add_operation_action(grid, "АРСЕНАЛ", Callable(self, "_open_arsenal"))
    _add_operation_action(grid, "МАСТЕРСТВО", Callable(self, "_open_mastery"))
    _add_operation_action(grid, "ПУТЬ К СЛАВЕ", Callable(self, "_open_glory"))
    _add_operation_action(grid, "НАСТРОЙКИ", Callable(self, "_open_settings"))
    add_child(operations_dialog)
    operations_dialog.popup_centered()

func _add_operation_action(parent: GridContainer, caption: String, action: Callable) -> void:
    var button := Button.new()
    button.text = caption
    button.custom_minimum_size = Vector2(270, 48)
    _style_button(button)
    button.pressed.connect(func():
        operations_dialog.hide()
        action.call()
    )
    parent.add_child(button)
func _open_settings() -> void:
    close_menu_panels()
    settings_menu.open_for(player)
func _open_mastery() -> void:
    close_menu_panels()
    if mastery_menu == null:
        mastery_menu = MasteryMenuScript.new()
        mastery_menu.name = "MasteryMenu"
        add_child(mastery_menu)
    mastery_menu.open_menu()
func _open_glory() -> void:
    close_menu_panels()
    if glory_menu == null:
        glory_menu = GloryMenuScript.new()
        add_child(glory_menu)
    glory_menu.open_menu()
func _on_match_finished(winner: String, _a: int, _b: int) -> void:
    var extraction_success := manager.mode == "shlyuz_extraction" and winner == "blue"
    var won := winner == "blue" or winner == "local_player"
    var progression := get_node_or_null("/root/BlackTide/ProgressionSystem")
    var battle_pass := get_node_or_null("/root/BlackTide/BattlePassMenu")
    if battle_pass:
        battle_pass.add_match_xp(100 if won else 35)
    var glory := get_node_or_null("/root/BlackTide/GloryRoadSystem")
    if glory: glory.record_match(won)
    var state := get_node_or_null("/root/BlackTideGameState")
    if state:
        var credit_mult := float(glory.credit_multiplier()) if glory else 1.0
        var xp_mult := float(glory.xp_multiplier()) if glory else 1.0
        var streaks := get_node_or_null("/root/BlackTide/KillstreakSystem")
        var kill_count: int = int(streaks.kills) if streaks else 0
        match_reward_credits = Economy.credits_for_match(kill_count,0,0,won,credit_mult)
        var extraction_bonus_xp := int(manager.extraction_secured_inventory.get("credits", 0)) if extraction_success else 0
        match_reward_xp = roundi((100 if won else 35) * xp_mult) + extraction_bonus_xp
        state.add_match_rewards(match_reward_credits,match_reward_xp,1.0,1.0)
        if won: state.contracts["wins"] = int(state.contracts.get("wins",0))+1
        state.save_profile()
    var mastery := get_node_or_null("/root/BlackTide/MasterySystem")
    if mastery and won: mastery.add_points(1)
    _show_post_match_summary(winner, extraction_success)

func _show_post_match_summary(winner: String, extraction_success: bool) -> void:
    if is_instance_valid(post_match_panel):
        post_match_panel.queue_free()
    set_combat_hud_visible(false)
    post_match_panel = PanelContainer.new()
    post_match_panel.name = "PostMatchSummary"
    post_match_panel.anchor_left = 0.20
    post_match_panel.anchor_right = 0.80
    post_match_panel.anchor_top = 0.14
    post_match_panel.anchor_bottom = 0.87
    post_match_panel.z_index = 100
    add_child(post_match_panel)
    var body := VBoxContainer.new()
    body.add_theme_constant_override("separation", 14)
    post_match_panel.add_child(body)
    var outcome := Label.new()
    outcome.name = "PostMatchOutcome"
    outcome.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
    outcome.add_theme_font_size_override("font_size", 34)
    outcome.text = "ЭВАКУАЦИЯ УСПЕШНА" if extraction_success else ("ПОБЕДА" if winner in ["blue", "local_player"] else "ПОРАЖЕНИЕ")
    body.add_child(outcome)
    var progression := get_node_or_null("/root/BlackTide/ProgressionSystem")
    var stats: Dictionary = progression.get("stats") if is_instance_valid(progression) else {}
    var kills := maxi(0, int(stats.get("kills", 0)) - int(match_stats_baseline.get("kills", 0)))
    var deaths := maxi(0, int(stats.get("deaths", 0)) - int(match_stats_baseline.get("deaths", 0)))
    var headshots := maxi(0, int(stats.get("headshots", 0)) - int(match_stats_baseline.get("headshots", 0)))
    var kd := float(kills) / maxf(1.0, float(deaths))
    var carried := manager.get_extraction_inventory("local_player")
    var items: Array = carried.get("items", [])
    var details := Label.new()
    details.name = "PostMatchStats"
    details.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
    details.text = "УБИЙСТВА %d   СМЕРТИ %d   K/D %.2f\nВ ГОЛОВУ %d   ВЫНЕСЕНО %d ПРЕДМ. / %d CR" % [kills,deaths,kd,headshots,items.size(),int(carried.get("credits",0))]
    body.add_child(details)
    var rewards := Label.new()
    rewards.name = "PostMatchRewards"
    rewards.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
    rewards.text = "НАГРАДА  /  +%d CREDITS   +%d XP   •   БОЕВОЙ ПРОПУСК +%d XP" % [match_reward_credits,match_reward_xp,match_reward_xp]
    body.add_child(rewards)
    var progress := ProgressBar.new()
    progress.name = "PostMatchBattlePassProgress"
    progress.max_value = 1000.0
    var battle_pass_state := get_node_or_null("/root/BlackTide/BattlePassMenu")
    progress.value = float(int(battle_pass_state.get("xp")) % 1000) if is_instance_valid(battle_pass_state) else 0.0
    body.add_child(progress)
    var actions := HBoxContainer.new()
    actions.alignment = BoxContainer.ALIGNMENT_CENTER
    actions.add_theme_constant_override("separation", 16)
    body.add_child(actions)
    var replay := Button.new()
    replay.name = "PlayAgainButton"
    replay.text = "ИГРАТЬ СНОВА"
    replay.custom_minimum_size = Vector2(220, 58)
    replay.pressed.connect(_replay_match)
    actions.add_child(replay)
    var hangar := Button.new()
    hangar.name = "ReturnToHangarButton"
    hangar.text = "В АНГАР"
    hangar.custom_minimum_size = Vector2(220, 58)
    hangar.pressed.connect(_return_to_hangar)
    actions.add_child(hangar)

func _replay_match() -> void:
    if is_instance_valid(post_match_panel): post_match_panel.queue_free()
    replay_requested.emit()

func _return_to_hangar() -> void:
    if is_instance_valid(post_match_panel): post_match_panel.queue_free()
    visible = false
    var lobby := get_node_or_null("/root/BlackTide/Lobby3D")
    if is_instance_valid(lobby): lobby.visible = true
    set_combat_hud_visible(false)

func _upgrade_inspected_weapon(weapon_id: String) -> void:
    var upgrade_manager := get_node_or_null("/root/BlackTide/ItemUpgradeManager")
    if not is_instance_valid(upgrade_manager):
        message.text = "СИСТЕМА УЛУЧШЕНИЙ НЕДОСТУПНА"
        return
    var result: Dictionary = upgrade_manager.call("upgrade",weapon_id,"weapon")
    if bool(result.get("ok",false)):
        _play_tactical_ui_audio()
        var profile: Dictionary = result.get("profile",{})
        var stats: Dictionary = profile.get("stats",{})
        message.text = "УЛУЧШЕНО ДО УР. %d  ·  УРОН +%.1f%%  ·  ТОЧНОСТЬ +%.1f%%" % [int(result.get("level",1)),float(stats.get("damage_pct",0.0)),float(stats.get("accuracy_pct",0.0))]
    else:
        var reason := str(result.get("reason","unknown"))
        message.text = "МАКСИМАЛЬНЫЙ УРОВЕНЬ" if reason == "max_level" else ("НЕДОСТАТОЧНО КРЕДИТОВ" if reason == "insufficient_credits" else "УЛУЧШЕНИЕ НЕДОСТУПНО")

func close_menu_panels() -> void:
    if is_instance_valid(inspector):
        inspector.visible = false
    if is_instance_valid(weapon_picker):
        weapon_picker.visible = false
    if is_instance_valid(settings_menu):
        settings_menu.visible = false
    if is_instance_valid(mastery_menu):
        mastery_menu.visible = false
    if is_instance_valid(glory_menu):
        glory_menu.visible = false
    if is_instance_valid(operations_dialog):
        operations_dialog.hide()
    var battle_pass := get_node_or_null("/root/BlackTide/BattlePassMenu")
    if is_instance_valid(battle_pass) and battle_pass.has_method("close_menu"):
        battle_pass.call("close_menu")

func _open_arsenal() -> void:
    close_menu_panels()
    var opening = true
    inspector.visible = opening
    weapon_picker.visible = false
    if opening:
        inspector.set("selected_category", "primary")
        inspector.call("_refresh_carousel")
        var selected_index := clampi(weapon_picker.selected, 0, maxi(0, weapon_picker.item_count - 1))
        inspector.show_weapon(str(weapon_picker.get_item_metadata(selected_index)))


func _close_arsenal() -> void:
    if is_instance_valid(inspector):
        inspector.visible = false
    var lobby := get_node_or_null("/root/BlackTide/Lobby3D")
    if is_instance_valid(lobby):
        lobby.visible = true
    set_combat_hud_visible(false)

func _open_gear_inspection(kind: String) -> void:
    _play_tactical_ui_audio()
    if is_instance_valid(inspector):
        inspector.visible = false
    var lobby := get_node_or_null("/root/BlackTide/Lobby3D")
    if is_instance_valid(lobby):
        lobby.visible = true
        if lobby.has_method("_focus_gear"):
            lobby.call("_focus_gear", kind)
    set_combat_hud_visible(false)

func _equip_inspected_weapon(weapon_id: String) -> void:
    if not is_instance_valid(player) or not is_instance_valid(player.weapon):
        message.text = "ОРУЖИЕ НЕДОСТУПНО"
        return
    var data: Dictionary = WeaponCatalogScript.get_weapon(weapon_id)
    if data.is_empty():
        message.text = "МОДЕЛЬ ОРУЖИЯ НЕ НАЙДЕНА"
        return
    var equipped := bool(player.weapon.call("equip_catalog_weapon", data))
    if not equipped:
        message.text = "НЕ УДАЛОСЬ ЭКИПИРОВАТЬ ОРУЖИЕ"
        return
    var game_state := get_node_or_null("/root/BlackTideGameState")
    if is_instance_valid(game_state) and game_state.has_method("set_equipped_item"):
        game_state.call("set_equipped_item","weapon",weapon_id)
    if is_instance_valid(weapon_picker):
        for index in range(weapon_picker.item_count):
            if str(weapon_picker.get_item_metadata(index)) == weapon_id:
                weapon_picker.select(index)
                break
    message.text = "ЭКИПИРОВАНО: " + str(data.get("name", weapon_id))
    _play_tactical_ui_audio()
func _style_button(button: Button) -> void:
    var normal := StyleBoxFlat.new()
    normal.bg_color = Color(0.025, 0.075, 0.11, 0.58)
    normal.border_color = Color(0.15, 0.72, 0.82, 0.78)
    normal.set_border_width_all(1)
    normal.set_corner_radius_all(22)
    normal.content_margin_left = 12
    normal.content_margin_right = 12
    normal.content_margin_top = 8
    normal.content_margin_bottom = 8
    var hover := normal.duplicate() as StyleBoxFlat
    hover.bg_color = Color(0.04, 0.19, 0.25, 0.88)
    hover.border_color = Color(0.25, 0.86, 0.92, 1.0)
    var pressed := normal.duplicate() as StyleBoxFlat
    pressed.bg_color = Color(0.08, 0.24, 0.29, 0.96)
    pressed.border_color = Color(0.96, 0.62, 0.25, 1.0)
    pressed.set_border_width_all(2)
    var disabled := normal.duplicate() as StyleBoxFlat
    disabled.bg_color = Color(0.025, 0.045, 0.06, 0.38)
    disabled.border_color = Color(0.24, 0.34, 0.39, 0.42)
    button.add_theme_stylebox_override("normal", normal)
    button.add_theme_stylebox_override("hover", hover)
    button.add_theme_stylebox_override("pressed", pressed)
    button.add_theme_stylebox_override("focus", hover)
    button.add_theme_stylebox_override("disabled", disabled)
    button.add_theme_color_override("font_color", Color(0.88, 0.95, 1.0))
    button.add_theme_color_override("font_hover_color", Color(0.38, 0.91, 0.96))
    button.add_theme_color_override("font_pressed_color", Color(1.0, 0.78, 0.46))
    button.add_theme_font_size_override("font_size", 13)
func _ammo(a: int,r: int) -> void: ammo_label.text="BT-04 %d / %d"%[a,r]
func _score(a: int,b: int) -> void: score_label.text="BLUE %d | %s | %d RED"%[a,manager.get_time_label(),b]
func _select_site() -> void:
    manager.select_bomb_site("B" if manager.bomb_site=="A" else "A")
    message.text="BOMB SITE "+manager.bomb_site
func _vehicle() -> void:
    message.text="В транспорте" if vehicles.interact() else "Вышли из транспорта"
func _language() -> void:
    var radio=get_node_or_null("/root/BlackTide/RadioVoiceManager")
    if radio: radio.set_language("en" if radio.language=="ru" else "ru")
func _case() -> void:
    var result: Dictionary = store.open_case(500)
    if not bool(result.get("ok",false)):
        message.text = "NOT ENOUGH CREDITS"
        return
    var reward: Dictionary = result.get("reward",{})
    message.text = "CASE: %s  |  +%d CREDITS  +%d GOLD" % [str(reward.get("rarity","?")).to_upper(),int(reward.get("credits",0)),int(reward.get("gold",0))]

func _open_killstreaks() -> void:
    close_menu_panels()
    var streaks := get_node_or_null("/root/BlackTide/KillstreakSystem")
    if streaks == null:
        return
    var dialog := AcceptDialog.new()
    operations_dialog = dialog
    dialog.exclusive = true
    dialog.title = "ВЫБОР 3 БОЕВЫХ СЕРИЙ"
    dialog.min_size = Vector2i(560,560)
    var panel := VBoxContainer.new()
    panel.add_theme_constant_override("separation",10)
    dialog.add_child(panel)
    var status := Label.new()
    status.text = "Устранения: %d  |  Выберите три награды до боя" % int(streaks.kills)
    panel.add_child(status)
    var options: Array[OptionButton] = []
    for slot in range(3):
        var row := HBoxContainer.new()
        var label := Label.new()
        label.text = "Слот %d" % (slot+1)
        label.custom_minimum_size.x = 70
        row.add_child(label)
        var picker := OptionButton.new()
        picker.size_flags_horizontal = Control.SIZE_EXPAND_FILL
        picker.add_item("— не назначено —")
        picker.set_item_metadata(0,"")
        for entry in StreakDefinitions.DEFINITIONS:
            picker.add_item("%s (%d)" % [str(entry["name"]),int(entry["kills"])])
            picker.set_item_metadata(picker.item_count-1,str(entry["id"]))
        var selected: String = str(streaks.selected_streaks[slot]) if slot < streaks.selected_streaks.size() else ""
        for index in range(picker.item_count):
            if str(picker.get_item_metadata(index)) == selected:
                picker.select(index)
                break
        row.add_child(picker)
        options.append(picker)
        panel.add_child(row)
    var save := Button.new()
    save.text = "СОХРАНИТЬ НАБОР"
    save.pressed.connect(func():
        var values: Array[String] = []
        for picker in options:
            values.append(str(picker.get_item_metadata(picker.selected)))
        if streaks.set_loadout(values[0],values[1],values[2]):
            status.text = "Набор сохранён. Активируйте доступные серии кнопками ниже."
        else:
            status.text = "Выберите разные киллстрики в трёх слотах."
    )
    panel.add_child(save)
    for slot in range(3):
        var activate := Button.new()
        activate.text = "АКТИВИРОВАТЬ СЛОТ %d" % (slot+1)
        activate.disabled = not streaks.get_available().has(str(streaks.selected_streaks[slot]))
        activate.pressed.connect(func():
            if streaks.activate_selected(slot,player):
                message.text = "АКТИВИРОВАНО: " + str(streaks.selected_streaks[slot])
                dialog.hide()
        )
        panel.add_child(activate)
    add_child(dialog)
    dialog.popup_centered()

func _search_raid_loot() -> void:
    var raid := get_node_or_null("/root/BlackTide/ShlyuzOpenWorld")
    if raid == null: message.text = "Рейд доступен на карте Шлюз"; return
    var best: Node = null
    var best_distance := 4.5
    for crate in get_tree().get_nodes_in_group("raid_loot"):
        if crate is Node3D:
            var distance: float = player.global_position.distance_to(crate.global_position)
            if distance < best_distance:
                best = crate
                best_distance = distance
    if best == null:
        message.text = "Подойдите к ящику с лутом"
        return
    message.text = "ОБЫСК ЯЩИКА..."
    raid.loot_search_completed.connect(func(_crate,reward): message.text = "НАЙДЕНО: +%d CREDITS" % reward,CONNECT_ONE_SHOT)
    raid.search_loot(best)
func _begin_raid_extraction() -> void:
    var raid := get_node_or_null("/root/BlackTide/ShlyuzOpenWorld")
    if raid == null:
        message.text = "Эвакуация доступна на карте Шлюз"
        return
    if player.global_position.distance_to(Vector3.ZERO) > 10.0:
        message.text = "Подойдите к площадке эвакуации"
        return
    message.text = "ВЕРТОЛЁТ ВЫЗВАН: 15 СЕК."
    raid.extraction_complete.connect(func(reward): message.text = "ЭВАКУАЦИЯ: +%d CREDITS" % int(reward.credits),CONNECT_ONE_SHOT)
    raid.begin_extraction()
func _open_battle_pass() -> void:
    var pass_menu := get_node_or_null("/root/BlackTide/BattlePassMenu")
    if pass_menu:
        pass_menu.open_menu()

func _inspect_weapon() -> void:
    var cosmetics := get_node_or_null("/root/BlackTide/Blueprints")
    if cosmetics:
        cosmetics.inspect_weapon(player.weapon)

func _play_tactical_ui_audio() -> void:
    var audio := get_node_or_null("/root/BlackTide/AudioManager")
    if is_instance_valid(audio):
        audio.call("play_ui_tone", 510.0, 0.065)
