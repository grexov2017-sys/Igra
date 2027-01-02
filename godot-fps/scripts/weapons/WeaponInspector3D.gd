extends Control
class_name BlackTideWeaponInspector3D

signal close_requested
signal gear_inspection_requested(kind: String)
const ThemeHelper = preload("res://scripts/ui/ThemeHelper.gd")
signal weapon_selected(weapon_id: String)
signal equip_requested(weapon_id: String)
signal upgrade_requested(weapon_id: String)
const Catalog = preload("res://scripts/weapons/WeaponCatalog.gd")
const WeaponBuilder = preload("res://scripts/weapons/ProceduralWeaponBuilder.gd")
const AttachmentBuilder = preload("res://scripts/weapons/AttachmentBuilder.gd")
var selected_id := "BT-AR01"
var yaw := PI * 0.5
var pitch := -0.12
var camera_distance := 4.1
var viewport: SubViewport
var pivot: Node3D
var camera: Camera3D
var touch_points: Dictionary = {}
var pinch_distance := 0.0
var weapon_model: Node3D
var title_label: Label
var stats_label: Label
var rarity_panel: PanelContainer
var category_bar: HBoxContainer
var carousel_row: HBoxContainer
var selected_category := "primary"
var selected_attachment_slot := "optic"
var attachment_info: VBoxContainer
var attachment_slots: HBoxContainer
var charm_model: Node3D
var installed_attachment_ids: Dictionary = {}
var mounted_attachment_nodes: Dictionary = {}
func _ready() -> void:
    set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    _build()
    ThemeHelper.apply_to_screen(self)
    show_weapon(selected_id)
func _build() -> void:
    var background := ColorRect.new()
    background.color = Color(0.035,0.055,0.085,0.96)
    background.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    add_child(background)
    var studio := SubViewportContainer.new()
    studio.anchor_right = 1.0
    studio.anchor_bottom = 1.0
    studio.offset_bottom = -150
    studio.stretch = true
    add_child(studio)
    viewport = SubViewport.new()
    viewport.size = Vector2i(1280,640)
    viewport.render_target_update_mode = SubViewport.UPDATE_ALWAYS
    viewport.own_world_3d = true
    studio.add_child(viewport)
    var world := WorldEnvironment.new()
    var env := Environment.new()
    env.background_mode = Environment.BG_COLOR
    env.background_color = Color("#18232d")
    env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
    env.ambient_light_color = Color("#a9c2d0")
    env.ambient_light_energy = 0.82
    env.tonemap_mode = Environment.TONE_MAPPER_ACES
    env.tonemap_exposure = 1.08
    env.glow_enabled = true
    env.glow_intensity = 0.16
    env.glow_strength = 0.62
    world.environment = env
    viewport.add_child(world)
    pivot = Node3D.new()
    viewport.add_child(pivot)
    camera = Camera3D.new()
    camera.position = Vector3(0,0.15,camera_distance)
    camera.fov = 38.0
    camera.current = true
    pivot.add_child(camera)
    var key := DirectionalLight3D.new()
    key.rotation_degrees = Vector3(-35,-28,0)
    key.light_energy = 2.35
    key.shadow_enabled = true
    viewport.add_child(key)
    var rim := DirectionalLight3D.new()
    rim.name = "WeaponRimLight"
    rim.rotation_degrees = Vector3(-18, 145, 0)
    rim.light_color = Color("#36c8e4")
    rim.light_energy = 1.65
    viewport.add_child(rim)
    var warm := OmniLight3D.new()
    warm.name = "WeaponWarmFill"
    warm.position = Vector3(2.2, -0.2, -1.0)
    warm.light_color = Color("#f0a45b")
    warm.light_energy = 1.15
    warm.omni_range = 5.5
    viewport.add_child(warm)
    var stage_floor := MeshInstance3D.new()
    stage_floor.name = "WeaponInspectionStage"
    var stage_mesh := CylinderMesh.new()
    stage_mesh.top_radius = 1.85
    stage_mesh.bottom_radius = 1.95
    stage_mesh.height = 0.12
    stage_mesh.radial_segments = 64
    stage_floor.mesh = stage_mesh
    stage_floor.position = Vector3(0, -1.05, 0)
    var stage_material := StandardMaterial3D.new()
    stage_material.albedo_color = Color("#26343d")
    stage_material.metallic = 0.72
    stage_material.roughness = 0.28
    stage_floor.material_override = stage_material
    viewport.add_child(stage_floor)
    var fill := OmniLight3D.new()
    fill.position = Vector3(-2,1.2,1.5)
    fill.light_energy = 0.8
    fill.omni_range = 6
    viewport.add_child(fill)
    var panel := PanelContainer.new()
    rarity_panel = panel
    panel.anchor_top = 1.0
    panel.anchor_right = 1.0
    panel.anchor_bottom = 1.0
    panel.offset_top = -92
    add_child(panel)
    var style := StyleBoxFlat.new()
    style.bg_color = Color(0.063,0.094,0.149,0.88)
    style.set_corner_radius_all(20)
    style.border_color = Color(0.2,0.48,0.62,0.9)
    style.set_border_width_all(1)
    panel.add_theme_stylebox_override("panel",style)
    var row := HBoxContainer.new()
    row.add_theme_constant_override("separation",18)
    panel.add_child(row)
    title_label = Label.new()
    title_label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    row.add_child(title_label)
    stats_label = Label.new()
    stats_label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    stats_label.add_theme_font_size_override("font_size", 13)
    row.add_child(stats_label)
    var zoom_out := Button.new()
    zoom_out.text = "−"
    zoom_out.pressed.connect(func(): _zoom(0.25))
    row.add_child(zoom_out)
    var zoom_in := Button.new()
    zoom_in.text = "+"
    zoom_in.pressed.connect(func(): _zoom(-0.25))
    row.add_child(zoom_in)
    var optic4 := Button.new()
    optic4.text = "4X"
    optic4.pressed.connect(func(): camera_distance = 1.65; camera.position.z = camera_distance)
    row.add_child(optic4)
    var optic8 := Button.new()
    optic8.text = "8X"
    optic8.pressed.connect(func(): camera_distance = 1.2; camera.position.z = camera_distance)
    row.add_child(optic8)
    var equip_button := Button.new()
    equip_button.pressed.connect(_play_tactical_ui_audio)
    equip_button.name = "EquipInspectedWeapon"
    equip_button.text = "ЭКИПИРОВАТЬ"
    equip_button.pressed.connect(func(): equip_requested.emit(selected_id))
    row.add_child(equip_button)
    var upgrade_button := Button.new()
    upgrade_button.pressed.connect(_play_tactical_ui_audio)
    upgrade_button.name = "UpgradeInspectedWeapon"
    upgrade_button.text = "УЛУЧШИТЬ"
    upgrade_button.pressed.connect(func(): upgrade_requested.emit(selected_id))
    row.add_child(upgrade_button)
    studio.gui_input.connect(_on_viewport_input)
    var top_bar := HBoxContainer.new()
    top_bar.anchor_left = 0.015
    top_bar.anchor_top = 0.015
    top_bar.anchor_right = 0.985
    top_bar.anchor_bottom = 0.105
    top_bar.add_theme_constant_override("separation", 8)
    add_child(top_bar)
    var back := Button.new()
    back.text = "← НАЗАД"
    back.custom_minimum_size = Vector2(130, 48)
    back.pressed.connect(func(): close_requested.emit())
    top_bar.add_child(back)
    category_bar = HBoxContainer.new()
    category_bar.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    category_bar.add_theme_constant_override("separation", 6)
    top_bar.add_child(category_bar)
    for entry in [["primary","ОСНОВНОЕ ОРУЖИЕ"],["sidearm","ПИСТОЛЕТЫ"],["armor","БРОНЯ"],["gloves","ПЕРЧАТКИ"]]:
        var category_button := Button.new()
        category_button.pressed.connect(_play_tactical_ui_audio)
        category_button.name = "Category_" + str(entry[0])
        category_button.text = str(entry[1])
        category_button.custom_minimum_size = Vector2(150, 48)
        category_button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
        category_button.pressed.connect(_select_category.bind(str(entry[0])))
        category_bar.add_child(category_button)
    attachment_slots = HBoxContainer.new()
    attachment_slots.anchor_left = 0.12
    attachment_slots.anchor_top = 0.115
    attachment_slots.anchor_right = 0.985
    attachment_slots.anchor_bottom = 0.19
    attachment_slots.add_theme_constant_override("separation", 7)
    add_child(attachment_slots)
    var slot_data := [
        ["optic", "ПРИЦЕЛ"], ["muzzle", "ДУШИТЕЛЬ / ДУЛО"], ["laser", "ЛЦУ"],
        ["magazine", "МАГАЗИН"], ["ammo", "БОЕПРИПАСЫ"], ["stock", "ПРИКЛАД"],
        ["camouflage", "КАМУФЛЯЖ"], ["charm", "БРЕЛОК"]
    ]
    for slot in slot_data:
        var slot_button := Button.new()
        slot_button.name = "AttachmentSlot_" + str(slot[0])
        slot_button.text = str(slot[1])
        slot_button.custom_minimum_size = Vector2(70, 70)
        slot_button.add_theme_font_size_override("font_size", 11)
        slot_button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
        slot_button.pressed.connect(_select_attachment_slot.bind(str(slot[0])))
        attachment_slots.add_child(slot_button)
        _style_attachment_slot_button(slot_button, str(slot[0]))
    var detail_panel := PanelContainer.new()
    detail_panel.anchor_left = 0.735
    detail_panel.anchor_top = 0.225
    detail_panel.anchor_right = 0.985
    detail_panel.anchor_bottom = 0.765
    add_child(detail_panel)
    attachment_info = VBoxContainer.new()
    attachment_info.add_theme_constant_override("separation", 10)
    detail_panel.add_child(attachment_info)
    _select_attachment_slot("optic")
    var carousel := PanelContainer.new()
    carousel.anchor_left = 0.015
    carousel.anchor_top = 0.79
    carousel.anchor_right = 0.985
    carousel.anchor_bottom = 0.87
    add_child(carousel)
    var carousel_scroll := ScrollContainer.new()
    carousel_scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_AUTO
    carousel_scroll.vertical_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
    carousel.add_child(carousel_scroll)
    carousel_row = HBoxContainer.new()
    carousel_row.add_theme_constant_override("separation", 7)
    carousel_scroll.add_child(carousel_row)
    _refresh_carousel()

func _select_category(category: String) -> void:
    selected_category = category
    if category == "armor":
        gear_inspection_requested.emit("vest")
        return
    if category == "gloves":
        gear_inspection_requested.emit("glove")
        return
    _refresh_carousel()
    var all_weapons: Array[Dictionary] = Catalog.all()
    for item in all_weapons:
        var item_category := str(item.get("category",""))
        if category == "sidearm" and item_category == "sidearm":
            show_weapon(str(item.get("id","")))
            return
        if category == "primary" and item_category in ["assault","smg","lmg","shotgun","sniper"]:
            show_weapon(str(item.get("id","")))
            return

func _refresh_carousel() -> void:
    if not is_instance_valid(carousel_row):
        return
    for child in carousel_row.get_children():
        child.queue_free()
    for item in Catalog.all():
        var item_category := str(item.get("category",""))
        if selected_category == "primary" and item_category not in ["assault","smg","lmg","shotgun","sniper"]:
            continue
        if selected_category == "sidearm" and item_category != "sidearm":
            continue
        if selected_category in ["armor","gloves"]:
            continue
        var item_id := str(item.get("id",""))
        var card := Button.new()
        var rarity := str(item.get("rarity","Обычное"))
        card.text = _rarity_star_text(rarity) + "  " + str(item.get("name",item_id)) + "\n" + rarity.to_upper() + "  •  " + str(item.get("price",item.get("cost","—"))) + " CR"
        card.custom_minimum_size = Vector2(190, 54)
        card.pressed.connect(show_weapon.bind(item_id))
        carousel_row.add_child(card)

func _rarity_star_text(rarity: String) -> String:
    var count := 1
    match rarity.to_lower():
        "rare", "редкое":
            count = 2
        "epic", "эпическое":
            count = 3
        "legendary", "легендарное":
            count = 4
        "mythic", "мифическое":
            count = 5
    return "★".repeat(count) + "☆".repeat(5 - count)

func show_weapon(weapon_id: String) -> void:
    var data: Dictionary = Catalog.get_weapon(weapon_id)
    if data.is_empty():
        return
    selected_id = weapon_id
    if is_instance_valid(weapon_model):
        weapon_model.queue_free()
    var inspection_skin := int(installed_attachment_ids.get("camouflage", data.get("skin_index", 0)))
    weapon_model = WeaponBuilder.build(data, inspection_skin)
    var category := str(data.get("category", ""))
    var external_kind := ""
    if category == "assault":
        external_kind = "assault_rifle"
    elif category == "sniper":
        external_kind = "sniper_rifle"
    if not external_kind.is_empty():
        var loader := get_node_or_null("/root/BlackTide/AssetLoader") as Node
        if loader:
            var candidate: Node3D = loader.call("instantiate_model_or_fallback", external_kind) as Node3D
            if is_instance_valid(candidate) and bool(candidate.get_meta("external_asset", false)):
                weapon_model.queue_free()
                weapon_model = candidate
            elif is_instance_valid(candidate):
                candidate.queue_free()
    if not is_instance_valid(weapon_model):
        weapon_model = _procedural_weapon()
    if weapon_model.get_node_or_null("Socket_Optic") == null:
        AttachmentBuilder.install_default_socket_metadata(weapon_model, category, absi(hash(weapon_id)))
    # AssetLoader may return an instantiated scene with an existing owner. Reparent
    # it explicitly so the inspector always owns one live model under its 3D pivot.
    var current_parent := weapon_model.get_parent()
    if is_instance_valid(current_parent) and current_parent != pivot:
        current_parent.remove_child(weapon_model)
    if weapon_model.get_parent() != pivot:
        pivot.add_child(weapon_model)
    _frame_weapon_model()
    _apply_installed_attachments()
    pivot.rotation = Vector3(pitch, yaw, 0.0)
    _focus_attachment_slot(selected_attachment_slot)
    title_label.text = str(data.get("name", weapon_id))
    stats_label.text = "УРОН %d   ТЕМП %d RPM   ТОЧНОСТЬ %d   МАГАЗИН %d" % [int(data.get("damage", 0)), int(data.get("rpm", 0)), int(data.get("accuracy", 0)), int(data.get("magazine", 0))]
    ThemeHelper.apply_rarity_card(rarity_panel, str(data.get("rarity", "Обычное")))
    weapon_selected.emit(weapon_id)


func _select_attachment_slot(slot: String) -> void:
    selected_attachment_slot = slot
    if not is_instance_valid(attachment_info):
        return
    for child in attachment_info.get_children():
        child.queue_free()
    var title := Label.new()
    title.text = "ОБВЕСЫ / " + slot.to_upper()
    title.add_theme_font_size_override("font_size", 20)
    attachment_info.add_child(title)
    var choices: Array = _attachment_choices(slot)
    var selected_name := Label.new()
    selected_name.text = "BLACK TIDE  ·  ВЫБЕРИТЕ ПРЕДМЕТ"
    selected_name.add_theme_font_size_override("font_size", 17)
    attachment_info.add_child(selected_name)
    for choice_index in range(choices.size()):
        var choice_button := Button.new()
        choice_button.text = str(choices[choice_index])
        choice_button.custom_minimum_size = Vector2(180, 46)
        choice_button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
        choice_button.pressed.connect(_choose_attachment.bind(slot, choice_index))
        var is_selected := int(installed_attachment_ids.get(slot, -1)) == choice_index and (choice_index > 0 or slot == "ammo")
        var state_label := "АКТИВНО" if is_selected else ("СТАНДАРТ" if slot == "ammo" and choice_index == 0 else ("БЕЗ ПРЕДМЕТА" if choice_index == 0 else "УСТАНОВИТЬ"))
        choice_button.text += "  ·  " + state_label
        attachment_info.add_child(choice_button)
    if slot == "charm":
        _focus_charm()
    else:
        _remove_charm()
        _focus_attachment_slot(slot)
    _refresh_attachment_carousel(slot, choices)

func _style_attachment_slot_button(button: Button, slot: String) -> void:
    var active: bool = int(installed_attachment_ids.get(slot, 0)) > 0
    var style := StyleBoxFlat.new()
    style.bg_color = Color(0.035, 0.075, 0.095, 0.96)
    style.border_color = Color(0.18, 0.92, 0.48, 1.0) if active else Color(0.18, 0.32, 0.42, 0.9)
    style.set_border_width_all(3 if active else 1)
    style.set_corner_radius_all(8)
    button.add_theme_stylebox_override("normal", style)
    button.add_theme_stylebox_override("hover", style)

func _refresh_attachment_carousel(slot: String, choices: Array) -> void:
    if not is_instance_valid(carousel_row):
        return
    for child in carousel_row.get_children():
        child.queue_free()
    for i in range(choices.size()):
        var card := Button.new()
        var active: bool = int(installed_attachment_ids.get(slot, -1)) == i and (i > 0 or slot == "ammo")
        var state_label := "АКТИВНО" if active else ("СТАНДАРТ" if slot == "ammo" and i == 0 else ("БЕЗ ПРЕДМЕТА" if i == 0 else "%d CR" % (250 + i * 175)))
        card.text = str(choices[i]) + "\n" + state_label
        card.custom_minimum_size = Vector2(210, 58)
        card.pressed.connect(_choose_attachment.bind(slot, i))
        carousel_row.add_child(card)

func _choose_attachment(slot: String, choice_index: int) -> void:
    installed_attachment_ids[slot] = choice_index
    for child in attachment_slots.get_children():
        if child is Button:
            var button := child as Button
            _style_attachment_slot_button(button, button.name.trim_prefix("AttachmentSlot_"))
    for child in attachment_info.get_children():
        child.queue_free()
    var equipped := choice_index > 0 or slot == "ammo"
    if slot in ["optic", "muzzle", "laser", "magazine", "ammo", "stock"]:
        _mount_inspected_attachment(slot, choice_index)
    elif slot == "camouflage":
        show_weapon(selected_id)
    elif slot == "charm":
        _focus_charm()
    var title := Label.new()
    title.text = "УСТАНОВЛЕНО · " + slot.to_upper() if equipped else "БАЗОВАЯ КОНФИГУРАЦИЯ"
    attachment_info.add_child(title)
    var rarity := Label.new()
    rarity.text = "РЕДКОСТЬ  ·  " + ("БАЗОВЫЙ" if not equipped else ("ЭПИЧЕСКИЙ" if choice_index >= 3 else "РЕДКИЙ"))
    rarity.add_theme_color_override("font_color", Color(0.38, 0.9, 0.58) if equipped else Color(0.65, 0.72, 0.78))
    attachment_info.add_child(rarity)
    var delta := Label.new()
    delta.text = "ТОЧНОСТЬ  +%d   УРОН  %s   ДИСТАНЦИЯ  +%d   RPM  +%d   ПЕРЕЗАРЯДКА  %s" % [choice_index * 2, "0" if not equipped else "-2", choice_index, 0, "−8%" if slot == "magazine" and equipped else "0%"]
    delta.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
    delta.add_theme_color_override("font_color", Color(0.3, 0.9, 0.52) if equipped else Color(0.75, 0.8, 0.84))
    attachment_info.add_child(delta)
    var action := Button.new()
    action.text = "ЭКИПИРОВАНО" if equipped else "БАЗОВОЕ"
    action.disabled = true
    action.custom_minimum_size.y = 48
    attachment_info.add_child(action)
    _refresh_attachment_carousel(slot, _attachment_choices(slot))
    if slot != "charm":
        _focus_attachment_slot(slot)

func _attachment_choices(slot: String) -> Array:
    var names := {
        "optic": ["Без предмета", "Коллиматор 1X", "Призма 2X", "Тактический 4X", "Снайперский 8X"],
        "muzzle": ["Без предмета", "Пламегаситель BLACK TIDE", "Глушитель «Тихий шторм»", "Дульный тормоз"],
        "laser": ["Без предмета", "ЛЦУ AN/PEQ", "Тактический фонарь", "Лазерный модуль"],
        "magazine": ["Без предмета", "Стандартный магазин", "Увеличенный магазин +15", "Барабанный магазин +30"],
        "ammo": ["Стандартные", "Экспансивные", "Бронебойные", "Дозвуковые"],
        "stock": ["Без предмета", "Телескопический приклад", "Складной приклад", "Прецизионный приклад"],
        "camouflage": ["Стандартный", "Графит", "Арктика", "Пустыня"],
        "charm": ["Без брелока", "Жетон BLACK TIDE", "Миниатюра «Фантом»"]
    }
    return names.get(slot, ["Без предмета"])

func _attachment_socket(slot: String) -> String:
    return {
        "optic": "Socket_Optic",
        "muzzle": "Socket_Muzzle",
        "laser": "Socket_Underbarrel",
        "magazine": "Socket_Magazine",
        "ammo": "Socket_Ammo",
        "stock": "Socket_Stock"
    }.get(slot, "")

func _mount_inspected_attachment(slot: String, choice_index: int) -> void:
    if not is_instance_valid(weapon_model):
        return
    var socket_name := _attachment_socket(slot)
    var socket := weapon_model.get_node_or_null(socket_name) as Node3D
    if socket == null:
        return
    if slot != "ammo" and choice_index == 0:
        for child in socket.get_children():
            child.queue_free()
        mounted_attachment_nodes.erase(slot)
        return
    var kind := "underbarrel" if slot == "laser" else slot
    var model_index := _attachment_model_index(slot, choice_index)
    var mounted := AttachmentBuilder.mount_attachment(weapon_model, kind, maxi(0, model_index))
    if is_instance_valid(mounted):
        mounted_attachment_nodes[slot] = mounted

func _apply_installed_attachments() -> void:
    for slot in ["optic", "muzzle", "laser", "magazine", "ammo", "stock"]:
        if installed_attachment_ids.has(slot):
            var index := int(installed_attachment_ids[slot])
            if index > 0 or slot == "ammo":
                _mount_inspected_attachment(slot, index)

func _attachment_model_index(slot: String, choice_index: int) -> int:
    if slot == "ammo":
        return choice_index
    var model_indices := {
        "optic": [-1, 1, 3, 4, 6],
        "muzzle": [-1, 1, 4, 2],
        "laser": [-1, 4, 3, 2],
        "magazine": [-1, 0, 3, 4],
        "stock": [-1, 1, 3, 2]
    }
    var options: Array = model_indices.get(slot, [])
    if choice_index < 0 or choice_index >= options.size():
        return maxi(0, choice_index - 1)
    return int(options[choice_index])

func _focus_attachment_slot(slot: String) -> void:
    if not is_instance_valid(camera):
        return
    var target := Vector3.ZERO
    var distance := 2.4
    match slot:
        "optic":
            target = Vector3(0, 0.22, -0.12)
            distance = 1.65
        "muzzle":
            target = Vector3(0, 0.02, -0.92)
            distance = 1.5
        "laser":
            target = Vector3(0, -0.13, -0.43)
            distance = 1.45
        "magazine":
            target = Vector3(0, -0.23, -0.02)
            distance = 1.45
        "ammo":
            target = Vector3(0.19, -0.12, -0.04)
            distance = 1.15
        "stock":
            target = Vector3(0, -0.01, 0.38)
            distance = 1.55
        "charm":
            target = Vector3(0.12, 0.08, -0.1)
            distance = 1.25
        _:
            target = Vector3.ZERO
            distance = 2.6
    var camera_target := target + Vector3(0, 0.22, distance)
    camera.position = camera_target
    var direction := target - camera.position
    if direction.length_squared() > 0.0001:
        camera.basis = Basis.looking_at(direction.normalized(), Vector3.UP)
    camera.fov = 34.0

func _focus_charm() -> void:
    if is_instance_valid(charm_model):
        charm_model.queue_free()
    charm_model = Node3D.new()
    charm_model.name = "BlackTideWeaponCharm"
    var ring := MeshInstance3D.new()
    var ring_mesh := TorusMesh.new()
    ring_mesh.inner_radius = 0.035
    ring_mesh.outer_radius = 0.055
    ring.mesh = ring_mesh
    var metal := StandardMaterial3D.new()
    metal.albedo_color = Color(0.72, 0.78, 0.82)
    metal.metallic = 0.9
    metal.roughness = 0.2
    ring.material_override = metal
    charm_model.add_child(ring)
    var token := MeshInstance3D.new()
    var token_mesh := SphereMesh.new()
    token_mesh.radius = 0.12
    token_mesh.height = 0.24
    token.mesh = token_mesh
    token.position.y = -0.16
    var token_material := StandardMaterial3D.new()
    token_material.albedo_color = Color(0.08, 0.68, 0.48)
    token_material.metallic = 0.72
    token.material_override = token_material
    charm_model.add_child(token)
    charm_model.position = Vector3(0.12, 0.08, -0.1)
    weapon_model.add_child(charm_model)
    _focus_attachment_slot("charm")

func _remove_charm() -> void:
    if is_instance_valid(charm_model):
        charm_model.queue_free()
        charm_model = null
    if is_instance_valid(camera):
        var tween := create_tween()
        tween.set_trans(Tween.TRANS_CUBIC)
        tween.set_ease(Tween.EASE_OUT)
        tween.tween_property(camera, "position", Vector3(0.0, 0.12, 4.15), 0.3)

func _frame_weapon_model() -> void:
    if not is_instance_valid(weapon_model):
        return
    var corners: Array[Vector3] = []
    _collect_weapon_bounds(weapon_model, Transform3D.IDENTITY, corners)
    if corners.is_empty():
        weapon_model.scale = Vector3.ONE
        return
    var bounds := AABB(corners[0], Vector3.ZERO)
    for point in corners:
        bounds = bounds.expand(point)
    var longitudinal_span := maxf(bounds.size.z, maxf(bounds.size.x, bounds.size.y))
    if longitudinal_span <= 0.001:
        return
    weapon_model.position = -bounds.get_center()
    weapon_model.scale = Vector3.ONE * (2.75 / longitudinal_span)
    camera_distance = 4.15
    camera.position = Vector3(0, 0.12, camera_distance)

func _collect_weapon_bounds(node: Node3D, parent_transform: Transform3D, points: Array[Vector3]) -> void:
    var current_transform := parent_transform * node.transform
    if node is MeshInstance3D:
        var mesh_node := node as MeshInstance3D
        if mesh_node.mesh != null:
            var local_bounds := mesh_node.mesh.get_aabb()
            for x_sign in [-1.0, 1.0]:
                for y_sign in [-1.0, 1.0]:
                    for z_sign in [-1.0, 1.0]:
                        var corner := local_bounds.position + Vector3(
                            local_bounds.size.x if x_sign > 0.0 else 0.0,
                            local_bounds.size.y if y_sign > 0.0 else 0.0,
                            local_bounds.size.z if z_sign > 0.0 else 0.0
                        )
                        points.append(current_transform * corner)
    for child in node.get_children():
        if child is Node3D:
            _collect_weapon_bounds(child as Node3D, current_transform, points)

func _procedural_weapon() -> Node3D:
    var root := Node3D.new()
    var material := StandardMaterial3D.new()
    material.albedo_color = Color(0.12,0.16,0.17)
    material.metallic = 0.72
    material.roughness = 0.42
    var body := MeshInstance3D.new()
    var box := BoxMesh.new()
    box.size = Vector3(0.18,0.16,1.15)
    body.mesh = box
    body.material_override = material
    root.add_child(body)
    var barrel := MeshInstance3D.new()
    var tube := CylinderMesh.new()
    tube.top_radius = 0.025
    tube.bottom_radius = 0.03
    tube.height = 0.55
    barrel.mesh = tube
    barrel.rotation.x = PI/2
    barrel.position.z = -0.82
    barrel.material_override = material
    root.add_child(barrel)
    var stock := MeshInstance3D.new()
    var stock_mesh := BoxMesh.new()
    stock_mesh.size = Vector3(0.16,0.19,0.42)
    stock.mesh = stock_mesh
    stock.position.z = 0.72
    stock.material_override = material
    root.add_child(stock)
    return root
func _on_viewport_input(event: InputEvent) -> void:
    if event is InputEventScreenTouch:
        if event.pressed:
            touch_points[event.index] = event.position
            if touch_points.size() == 2:
                var points: Array = touch_points.values()
                pinch_distance = points[0].distance_to(points[1])
        else:
            touch_points.erase(event.index)
            pinch_distance = 0.0
    elif event is InputEventScreenDrag:
        if touch_points.size() >= 2:
            touch_points[event.index] = event.position
            var points: Array = touch_points.values()
            var distance: float = points[0].distance_to(points[1])
            if pinch_distance > 0.0: _zoom((pinch_distance-distance)*0.006)
            pinch_distance = distance
        else:
            yaw -= event.relative.x*0.009
            pitch = clampf(pitch-event.relative.y*0.007,-1.15,1.15)
            pivot.rotation = Vector3(pitch,yaw,0)
    elif event is InputEventMouseMotion and Input.is_mouse_button_pressed(MOUSE_BUTTON_LEFT):
        yaw -= event.relative.x*0.009
        pitch = clampf(pitch-event.relative.y*0.007,-1.15,1.15)
        pivot.rotation = Vector3(pitch,yaw,0)
    elif event is InputEventMouseButton and event.pressed:
        if event.button_index == MOUSE_BUTTON_WHEEL_UP: _zoom(-0.22)
        elif event.button_index == MOUSE_BUTTON_WHEEL_DOWN: _zoom(0.22)
func _zoom(amount: float) -> void:
    camera_distance = clampf(camera_distance+amount,1.2,6.0)
    camera.position.z = camera_distance

func _play_tactical_ui_audio() -> void:
    var audio := get_node_or_null("/root/BlackTide/AudioManager")
    if is_instance_valid(audio):
        audio.call("play_ui_tone", 520.0, 0.07)
