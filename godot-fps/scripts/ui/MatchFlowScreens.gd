extends CanvasLayer
class_name BlackTideMatchFlowScreens

signal cancelled
signal round_ready(loadout: Dictionary)

const BG := Color("#07131d")
const PANEL := Color(0.025, 0.075, 0.105, 0.94)
const CYAN := Color("#25c7d9")
const AMBER := Color("#f3a544")
const WHITE := Color("#edf5f7")
const MUTED := Color("#9bb0bd")
const WeaponBuilder = preload("res://scripts/weapons/ArtisticWeaponBuilder.gd")
const WeaponCatalog = preload("res://scripts/weapons/WeaponCatalog.gd")
const GearCatalog = preload("res://scripts/equipment/GearCatalog.gd")
const ArmorCatalog = preload("res://scripts/equipment/ArmorCatalog.gd")
const OutfitCatalog = preload("res://scripts/equipment/OutfitCatalog.gd")
const TacticalArenaBuilder = preload("res://scripts/world/TacticalArenaBuilder.gd")
const LevelBuilder = preload("res://scripts/world/LevelBuilder.gd")

var phase := "idle"
var elapsed := 0.0
var phase_elapsed := 0.0
var selected_map := "harbor"
var selected_weapon := "BT-01"
var selected_weapon_data: Dictionary = {}
var selected_kit := 0
var search_label: Label
var countdown_label: Label
var search_root: Control
var prep_root: Control
var world_root: Control
var viewport: SubViewport
var camera: Camera3D
var map_stage := false
var kit_buttons: Array[Button] = []
var loadout_labels: Array[Label] = []
var loadout_label_keys: Array[String] = []
var current_loadout: Dictionary = {}

func begin(map_id: String, weapon_name: String, weapon_data: Dictionary = {}) -> void:
    selected_map = map_id
    selected_weapon = weapon_name
    selected_weapon_data = weapon_data.duplicate(true)
    selected_kit = 0
    var game_state := get_node_or_null("/root/BlackTideGameState")
    if is_instance_valid(game_state):
        selected_kit = clampi(int(game_state.get("active_loadout_index")), 0, 4)
        var initial_preset: Variant = game_state.call("get_loadout_preset", selected_kit)
        if initial_preset is Dictionary:
            current_loadout = initial_preset.duplicate(true)
    else:
        current_loadout = {"weapon": selected_weapon}
    elapsed = 0.0
    phase_elapsed = 0.0
    phase = "search"
    _build_world(false)
    _build_search_screen()
    _build_prep_screen()
    search_root.visible = true
    prep_root.visible = false
    visible = true

func _process(delta: float) -> void:
    if phase == "idle":
        return
    elapsed += delta
    phase_elapsed += delta
    if is_instance_valid(camera):
        if map_stage:
            camera.position = Vector3(80.0 + sin(elapsed * 0.12) * 28.0, 82.0 + sin(elapsed * 0.2) * 3.0, 112.0)
            _orient_camera(Vector3.ZERO)
        else:
            camera.position.x = sin(elapsed * 0.12) * 0.7
            camera.position.y = 3.2 + sin(elapsed * 0.2) * 0.12
            _orient_camera(Vector3(0, 0.8, 0))
    if phase == "search" and is_instance_valid(search_label):
        search_label.text = "ПОИСК МАТЧА  %02d:%02d" % [int(int(elapsed) / 60), int(elapsed) % 60]
        if phase_elapsed >= 5.0:
            _show_preparation()
    elif phase == "prepare":
        var remaining := 3 - int(phase_elapsed)
        if is_instance_valid(countdown_label):
            countdown_label.text = "ПРИГОТОВЬТЕСЬ!\n%d" % maxi(remaining, 1)
        if phase_elapsed >= 3.0:
            phase = "idle"
            prep_root.visible = false
            var game_state := get_node_or_null("/root/BlackTideGameState")
            if is_instance_valid(game_state):
                var equipped_value: Variant = game_state.get("equipped_loadout")
                if equipped_value is Dictionary:
                    current_loadout = equipped_value.duplicate(true)
            round_ready.emit(current_loadout.duplicate(true))
            queue_free()

func _build_world(for_map: bool) -> void:
    if is_instance_valid(world_root):
        world_root.queue_free()
    var root := Control.new()
    root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    root.mouse_filter = Control.MOUSE_FILTER_IGNORE
    add_child(root)
    world_root = root
    move_child(root, 0)
    var container := SubViewportContainer.new()
    container.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    container.stretch = true
    root.add_child(container)
    viewport = SubViewport.new()
    viewport.size = Vector2i(1600, 900)
    viewport.render_target_update_mode = SubViewport.UPDATE_ALWAYS
    viewport.own_world_3d = true
    container.add_child(viewport)
    if not for_map or selected_map == "shlyuz":
        var env_node := WorldEnvironment.new()
        var env := Environment.new()
        env.background_mode = Environment.BG_COLOR
        env.background_color = Color("#101d27")
        env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
        env.ambient_light_color = Color("#8da9b7")
        env.ambient_light_energy = 0.65
        env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
        env_node.environment = env
        viewport.add_child(env_node)
    var stage := Node3D.new()
    stage.name = "BLACK_TIDE_MatchFlowStage"
    viewport.add_child(stage)
    map_stage = for_map
    if for_map:
        var map_builder: Node3D
        if selected_map == "shlyuz":
            var shlyuz_preview := LevelBuilder.new()
            shlyuz_preview.build("shlyuz")
            map_builder = shlyuz_preview
        else:
            var arena_preview := TacticalArenaBuilder.new()
            arena_preview.build(selected_map)
            map_builder = arena_preview
        map_builder.name = "SelectedMapPanorama"
        stage.add_child(map_builder)
    else:
        _make_box(stage, "HangarFloor", Vector3(0, -0.25, 0), Vector3(34, 0.5, 24), Color("#26343b"))
        _make_box(stage, "RearWall", Vector3(0, 4.0, -10), Vector3(34, 8, 0.5), Color("#172a36"))
        for x in [-12.0, -8.0, 8.0, 12.0]:
            _make_box(stage, "HangarPillar", Vector3(x, 3.0, -6.0), Vector3(0.55, 6, 0.65), Color("#40515a"))
            _make_box(stage, "LightStrip", Vector3(x, 6.1, -5.5), Vector3(2.2, 0.08, 0.12), CYAN)
        _make_box(stage, "CaseBase", Vector3(0, 0.45, 0), Vector3(5.4, 0.9, 3.1), Color("#101b22"))
        _make_box(stage, "CaseLid", Vector3(0, 1.35, -1.35), Vector3(5.4, 1.8, 0.3), Color("#253e49"))
        _make_box(stage, "CaseInnerGlow", Vector3(0, 0.95, 0), Vector3(4.5, 0.06, 2.3), Color("#1c6570"))
        if selected_weapon_data.is_empty():
            _make_box(stage, "SelectedWeaponReceiver", Vector3(0, 1.45, 0), Vector3(3.2, 0.22, 0.35), Color("#a5b0b3"))
            _make_box(stage, "WeaponBarrel", Vector3(2.1, 1.45, 0), Vector3(1.3, 0.11, 0.12), Color("#39464d"))
            _make_box(stage, "WeaponStock", Vector3(-1.9, 1.45, 0), Vector3(0.9, 0.4, 0.28), Color("#18252b"))
        else:
            var weapon_model: Node3D = WeaponBuilder.build(selected_weapon_data)
            weapon_model.name = "SelectedWeapon_3D_Model"
            weapon_model.position = Vector3(0, 1.52, 0)
            weapon_model.rotation.y = PI / 2.0
            weapon_model.scale = Vector3.ONE * 1.25
            stage.add_child(weapon_model)
    var key := DirectionalLight3D.new()
    key.rotation_degrees = Vector3(-48, -32, 0)
    key.light_energy = 1.25
    stage.add_child(key)
    var fill := OmniLight3D.new()
    fill.position = Vector3(0, 5, 2)
    fill.light_color = CYAN
    fill.light_energy = 2.0
    fill.omni_range = 16.0
    stage.add_child(fill)
    camera = Camera3D.new()
    camera.position = Vector3(0, 3.2, 12) if not for_map else Vector3(80, 82, 112)
    camera.fov = 48
    stage.add_child(camera)
    _orient_camera(Vector3.ZERO if for_map else Vector3(0, 0.8, 0))

func _orient_camera(target: Vector3) -> void:
    if not is_instance_valid(camera):
        return
    var direction := target - camera.position
    if direction.length_squared() <= 0.0001:
        return
    camera.basis = Basis.looking_at(direction.normalized(), Vector3.UP)

func _make_box(parent: Node3D, node_name: String, pos: Vector3, dimensions: Vector3, color: Color) -> void:
    var mesh_instance := MeshInstance3D.new()
    mesh_instance.name = node_name
    var mesh := BoxMesh.new()
    mesh.size = dimensions
    mesh_instance.mesh = mesh
    var material := StandardMaterial3D.new()
    material.albedo_color = color
    material.metallic = 0.62
    material.roughness = 0.38
    mesh_instance.material_override = material
    mesh_instance.position = pos
    parent.add_child(mesh_instance)

func _panel(parent: Control, name_text: String, left: float, top: float, right: float, bottom: float) -> PanelContainer:
    var panel := PanelContainer.new()
    panel.name = name_text
    panel.anchor_left = left
    panel.anchor_top = top
    panel.anchor_right = right
    panel.anchor_bottom = bottom
    var style := StyleBoxFlat.new()
    style.bg_color = PANEL
    style.border_color = Color("#315466")
    style.set_border_width_all(1)
    style.set_corner_radius_all(8)
    style.content_margin_left = 14
    style.content_margin_right = 14
    style.content_margin_top = 10
    style.content_margin_bottom = 10
    panel.add_theme_stylebox_override("panel", style)
    parent.add_child(panel)
    return panel

func _label(text_value: String, size: int, color: Color) -> Label:
    var label := Label.new()
    label.text = text_value
    label.add_theme_font_size_override("font_size", size)
    label.add_theme_color_override("font_color", color)
    label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
    return label

func _build_search_screen() -> void:
    search_root = Control.new()
    search_root.name = "MatchSearchScreen"
    search_root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    add_child(search_root)
    var header := _panel(search_root, "SearchHeader", 0.34, 0.035, 0.66, 0.13)
    search_label = _label("ПОИСК МАТЧА  00:00", 24, WHITE)
    search_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
    header.add_child(search_label)
    var cancel := Button.new()
    cancel.name = "CancelMatchSearch"
    cancel.text = "X"
    cancel.anchor_left = 0.94
    cancel.anchor_top = 0.035
    cancel.anchor_right = 0.98
    cancel.anchor_bottom = 0.13
    cancel.pressed.connect(_cancel_search)
    search_root.add_child(cancel)
    var contract := _panel(search_root, "DailyContractCard", 0.025, 0.28, 0.245, 0.66)
    var contract_col := VBoxContainer.new()
    contract.add_child(contract_col)
    var progression := get_node_or_null("/root/BlackTide/ProgressionSystem")
    var active_contract: Dictionary = {}
    if is_instance_valid(progression):
        var available_contracts: Array[Dictionary] = progression.get_contracts()
        if not available_contracts.is_empty():
            active_contract = available_contracts[0]
    var contract_title := str(active_contract.get("title", "Уничтожить 20 противников"))
    var contract_target := maxi(1, int(active_contract.get("target", 20)))
    var contract_progress := clampi(int(active_contract.get("progress", 0)), 0, contract_target)
    contract_col.add_child(_label("АКТИВНЫЙ КОНТРАКТ", 14, CYAN))
    contract_col.add_child(_label(contract_title, 18, WHITE))
    contract_col.add_child(_label("Награда: %d CREDITS" % int(active_contract.get("reward", 450)), 12, MUTED))
    var progress := ProgressBar.new()
    progress.max_value = contract_target
    progress.value = contract_progress
    progress.show_percentage = false
    contract_col.add_child(progress)
    contract_col.add_child(_label("%d / %d" % [contract_progress, contract_target], 16, AMBER))
    var leaders := _panel(search_root, "DailyLeadersCard", 0.755, 0.22, 0.975, 0.72)
    var leader_col := VBoxContainer.new()
    leaders.add_child(leader_col)
    leader_col.add_child(_label("ЛУЧШИЕ ИГРОКИ ДНЯ", 15, CYAN))
    leader_col.add_child(_label("ЗАГРУЗКА РЕЙТИНГА…", 12, MUTED))
    call_deferred("_load_daily_leaders", leader_col)
    var status := _label("Идёт подбор игроков согласно вашей лиге", 16, WHITE)
    status.anchor_left = 0.25
    status.anchor_top = 0.88
    status.anchor_right = 0.75
    status.anchor_bottom = 0.96
    status.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
    search_root.add_child(status)
    var weapon_caption := _label("BLACK TIDE  /  %s  /  %s" % [selected_map.to_upper(), selected_weapon], 11, MUTED)
    weapon_caption.anchor_left = 0.34
    weapon_caption.anchor_top = 0.15
    weapon_caption.anchor_right = 0.66
    weapon_caption.anchor_bottom = 0.2
    weapon_caption.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
    search_root.add_child(weapon_caption)

func _load_daily_leaders(parent: VBoxContainer) -> void:
    var clans := get_node_or_null("/root/BlackTide/ClanAndLeaderboardSystem")
    if not is_instance_valid(clans) or not clans.has_method("fetch_daily_leaderboard_cloud"):
        return
    var rows: Array[Dictionary] = await clans.fetch_daily_leaderboard_cloud()
    if not is_instance_valid(parent):
        return
    _render_daily_leaders(parent, rows)

func _render_daily_leaders(parent: VBoxContainer, rows: Array[Dictionary]) -> void:
    for child in parent.get_children():
        if child is Label and (child as Label).text != "ЛУЧШИЕ ИГРОКИ ДНЯ":
            child.queue_free()
    if rows.is_empty():
        parent.add_child(_label("Сегодня ещё нет подтверждённых результатов", 12, MUTED))
        return
    var categories := [
        {"key":"kills","title":"УСТРАНЕНИЯ"},
        {"key":"headshots","title":"ХЕДШОТЫ"},
        {"key":"dominations","title":"ДОМИНАЦИИ"},
        {"key":"assists","title":"ПОМОЩЬ"}
    ]
    for category in categories:
        var ranked: Array[Dictionary] = []
        for row in rows:
            if row is Dictionary:
                ranked.append(row)
        var metric_key := str(category.get("key", "kills"))
        ranked.sort_custom(func(a: Dictionary, b: Dictionary) -> bool:
            return int(a.get(metric_key, 0)) > int(b.get(metric_key, 0))
        )
        parent.add_child(_label(str(category.get("title", "")).to_upper(), 11, AMBER))
        var shown := 0
        for row in ranked:
            var score := int(row.get(metric_key, 0))
            if score <= 0:
                continue
            var nickname := str(row.get("display_name", row.get("player_id", "ОПЕРАТОР")))
            parent.add_child(_label("%02d  %s  •  %d" % [shown + 1, nickname, score], 11, WHITE))
            shown += 1
            if shown >= 3:
                break
        if shown == 0:
            parent.add_child(_label("Пока нет результатов", 10, MUTED))

func _build_prep_screen() -> void:
    prep_root = Control.new()
    prep_root.name = "PreRoundLoadoutScreen"
    prep_root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    add_child(prep_root)
    var left := _panel(prep_root, "LeftLoadoutPanel", 0.02, 0.18, 0.25, 0.78)
    var left_col := VBoxContainer.new()
    left.add_child(left_col)
    left_col.add_child(_label("БОЕВОЙ КОМПЛЕКТ", 15, CYAN))
    for slot in ["weapon", "secondary", "throwable", "knife", "specialization"]:
        _add_loadout_line(left_col, slot)
    var right := _panel(prep_root, "RightLoadoutPanel", 0.75, 0.18, 0.98, 0.78)
    var right_col := VBoxContainer.new()
    right.add_child(right_col)
    right_col.add_child(_label("ЗАЩИТА И СНАРЯЖЕНИЕ", 15, CYAN))
    for slot in ["helmet", "vest", "glove", "consumables", "grenades", "stimulants"]:
        _add_loadout_line(right_col, slot)
    _refresh_loadout_panels()
    var kits := _panel(prep_root, "KitSelector", 0.02, 0.81, 0.34, 0.97)
    var kit_row := HBoxContainer.new()
    kits.add_child(kit_row)
    for index in range(5):
        var button := Button.new()
        button.name = "PrepLoadoutKit_" + str(index + 1)
        button.text = "КОМПЛЕКТ %d" % (index + 1)
        button.toggle_mode = true
        button.button_pressed = index == selected_kit
        button.pressed.connect(_select_kit.bind(index))
        kit_row.add_child(button)
        kit_buttons.append(button)
    countdown_label = _label("ПРИГОТОВЬТЕСЬ!\n3", 42, AMBER)
    countdown_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
    countdown_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
    countdown_label.anchor_left = 0.34
    countdown_label.anchor_top = 0.36
    countdown_label.anchor_right = 0.66
    countdown_label.anchor_bottom = 0.66
    countdown_label.add_theme_color_override("font_shadow_color", Color.BLACK)
    countdown_label.add_theme_constant_override("shadow_offset_x", 2)
    countdown_label.add_theme_constant_override("shadow_offset_y", 2)
    prep_root.add_child(countdown_label)
    var map_name := _label("ЛОКАЦИЯ  /  " + selected_map.to_upper(), 12, CYAN)
    map_name.anchor_left = 0.35
    map_name.anchor_top = 0.08
    map_name.anchor_right = 0.65
    map_name.anchor_bottom = 0.14
    map_name.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
    prep_root.add_child(map_name)

func _show_preparation() -> void:
    phase = "prepare"
    phase_elapsed = 0.0
    search_root.visible = false
    prep_root.visible = true
    _build_world(true)

func _add_loadout_line(parent: VBoxContainer, slot: String) -> void:
    var captions := {
        "weapon":"Основное", "secondary":"Второе", "throwable":"Лёгкое",
        "knife":"Ножи", "specialization":"Специализация", "helmet":"Голова",
        "vest":"Бронежилет", "glove":"Перчатки", "consumables":"Расходники",
        "grenades":"Гранаты", "stimulants":"Стимуляторы"
    }
    var line := _label("", 12, WHITE)
    line.name = "Loadout_" + slot
    parent.add_child(line)
    loadout_labels.append(line)
    loadout_label_keys.append(slot)

func _refresh_loadout_panels() -> void:
    for index in range(loadout_labels.size()):
        var slot := loadout_label_keys[index]
        var value: Variant = current_loadout.get(slot, "")
        var display := _resolve_loadout_name(slot, str(value))
        if slot == "weapon" and display.is_empty():
            display = selected_weapon
        if slot == "grenades" or slot == "stimulants":
            loadout_labels[index].text = "%s: %s" % ["Гранаты" if slot == "grenades" else "Стимуляторы", display]
        else:
            var captions := {
                "weapon":"Основное", "secondary":"Второе", "throwable":"Лёгкое",
                "knife":"Ножи", "specialization":"Специализация", "helmet":"Голова",
                "vest":"Бронежилет", "glove":"Перчатки", "consumables":"Расходники"
            }
            loadout_labels[index].text = "%s: %s" % [str(captions.get(slot, slot)), display if not display.is_empty() else "Не выбрано"]


func _resolve_loadout_name(slot: String, item_id: String) -> String:
    if item_id.is_empty():
        return "Не выбрано"
    var catalog: Array = []
    match slot:
        "weapon", "secondary", "knife":
            catalog = WeaponCatalog.all()
        "helmet", "mask":
            catalog = GearCatalog.masks()
        "glove":
            catalog = GearCatalog.gloves()
        "vest":
            catalog = ArmorCatalog.all()
        "outfit":
            catalog = OutfitCatalog.all()
        _:
            return item_id.replace("_", " ").to_upper()
    for entry in catalog:
        if str(entry.get("id", "")) == item_id:
            return str(entry.get("name", item_id))
    return item_id.replace("_", " ").to_upper()

func _select_kit(index: int) -> void:
    var game_state := get_node_or_null("/root/BlackTideGameState")
    if is_instance_valid(game_state):
        var selected: bool = bool(game_state.call("select_loadout", index))
        if not selected:
            return
        var selected_preset: Variant = game_state.call("get_loadout_preset", index)
        if selected_preset is Dictionary:
            current_loadout = selected_preset.duplicate(true)
    selected_kit = index
    _refresh_loadout_panels()
    for i in range(kit_buttons.size()):
        kit_buttons[i].button_pressed = i == index

func _cancel_search() -> void:
    phase = "idle"
    cancelled.emit()
    queue_free()
