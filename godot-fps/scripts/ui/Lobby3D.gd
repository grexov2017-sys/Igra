extends CanvasLayer
class_name BlackTideLobby

signal section_selected(section: String)

const ThemeHelper = preload("res://scripts/ui/ThemeHelper.gd")
const Economy = preload("res://scripts/core/EconomyBalance.gd")
const GearCatalog = preload("res://scripts/equipment/GearCatalog.gd")
const OutfitCatalog = preload("res://scripts/equipment/OutfitCatalog.gd")
const ArmorCatalog = preload("res://scripts/equipment/ArmorCatalog.gd")
const MapCatalog = preload("res://scripts/world/MapCatalog.gd")
const WeaponCatalog = preload("res://scripts/weapons/WeaponCatalog.gd")
const OperatorCustomizer = preload("res://scripts/player/CharacterCustomizer.gd")
const WeaponBuilder = preload("res://scripts/weapons/ArtisticWeaponBuilder.gd")
const TacticalMapPreview = preload("res://scripts/ui/LocationTacticalMapPreview.gd")
const HangarSetDressing = preload("res://scripts/world/HangarSetDressing.gd")
const MatchFlowScreens = preload("res://scripts/ui/MatchFlowScreens.gd")

const INK := Color("#07111b")
const PANEL := Color("#0b1b29")
const PANEL_LIGHT := Color("#122a3a")
const CYAN := Color("#25c7d9")
const AMBER := Color("#f3a544")
const WHITE := Color("#edf5f7")
const MUTED := Color("#9bb0bd")

var masks: Array[Dictionary] = []
var gloves: Array[Dictionary] = []
var weapons: Array[Dictionary] = []
var outfits: Array[Dictionary] = []
var vests: Array[Dictionary] = []
var mask_index := 0
var glove_index := 0
var weapon_index := 0
var vest_index := 0
var outfit_index := 0
var face_emotion_index := 0
var inspection_mode := "full"
var camera_focus_target := Vector3(0, 1.12, 0)
var camera_tween: Tween
var last_face_expression := "Smirk_Lobby"
var viewport: SubViewport
var operator: Node3D
var lobby_camera: Camera3D
var customizer: Node3D
var lobby_weapon: Node3D
var lobby_weapon_mount: BoneAttachment3D
var dragging := false
var last_pointer := Vector2.ZERO
var yaw := PI
var info: Label
var wallet_label: Label
var map_picker: OptionButton
var mode_picker: OptionButton
var selected_map_id := "harbor"
var selected_mode := "team_deathmatch"
var network_status_label: Label
var battle_hint_label: Label
var profile_rank_label: Label
var profile_xp_label: Label
var profile_xp_bar: ProgressBar
var mission_map_label: Label
var mission_mode_label: Label
var mission_objective_label: Label
var mission_map_brief_label: Label
var more_dialog: AcceptDialog
var map_preview_dialog: AcceptDialog
var map_preview_body: RichTextLabel
var mode_screen: Control
var mode_cards: Array[Button] = []
var map_cards: Array[Button] = []
var selected_mode_label: Label
var selected_map_label: Label
var selected_map_intel_label: Label

func _ready() -> void:
    layer = 80
    masks = GearCatalog.masks()
    gloves = GearCatalog.gloves()
    outfits = OutfitCatalog.all()
    vests = ArmorCatalog.all()
    weapons = WeaponCatalog.all()
    _restore_saved_loadout_indices()
    _build_scene()
    _build_ui()
    _refresh_loadout()
    _refresh_wallet()
    ThemeHelper.apply_to_screen(self)
    print("BLACK TIDE CINEMATIC LOBBY READY")

func _process(_delta: float) -> void:
    _refresh_wallet()
    _refresh_player_identity()
    _refresh_mission_intel()
    if inspection_mode != "full":
        _orient_lobby_camera()

func _orient_lobby_camera() -> void:
    if not is_instance_valid(lobby_camera) or not lobby_camera.is_inside_tree():
        return
    var direction := camera_focus_target - lobby_camera.global_position
    if direction.length_squared() <= 0.0001:
        return
    var camera_transform := lobby_camera.global_transform
    camera_transform.basis = Basis.looking_at(direction.normalized(), Vector3.UP)
    lobby_camera.global_transform = camera_transform

func _build_player_identity() -> void:
    var card := PanelContainer.new()
    card.name = "PlayerIdentityCard"
    card.anchor_left = 0.02
    card.anchor_top = 0.035
    card.anchor_right = 0.34
    card.anchor_bottom = 0.145
    card.add_theme_stylebox_override("panel", _panel_style(Color(0.025, 0.065, 0.09, 0.92), Color("#426273"), 10))
    add_child(card)
    var row := HBoxContainer.new()
    row.add_theme_constant_override("separation", 12)
    row.alignment = BoxContainer.ALIGNMENT_CENTER
    card.add_child(row)
    var emblem := Label.new()
    emblem.text = "BT"
    emblem.custom_minimum_size = Vector2(48, 42)
    emblem.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
    emblem.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
    emblem.add_theme_font_size_override("font_size", 22)
    emblem.add_theme_color_override("font_color", AMBER)
    row.add_child(emblem)
    var details := VBoxContainer.new()
    details.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    details.add_theme_constant_override("separation", 1)
    row.add_child(details)
    profile_rank_label = Label.new()
    profile_rank_label.text = "RECRUIT  /  УРОВЕНЬ 01"
    profile_rank_label.add_theme_font_size_override("font_size", 15)
    profile_rank_label.add_theme_color_override("font_color", WHITE)
    details.add_child(profile_rank_label)
    profile_xp_bar = ProgressBar.new()
    profile_xp_bar.custom_minimum_size.y = 7
    profile_xp_bar.show_percentage = false
    profile_xp_bar.max_value = 100
    details.add_child(profile_xp_bar)
    profile_xp_label = Label.new()
    profile_xp_label.text = "0 / 100 XP  •  ПРОФИЛЬ ОПЕРАТОРА"
    profile_xp_label.add_theme_font_size_override("font_size", 12)
    profile_xp_label.add_theme_color_override("font_color", MUTED)
    details.add_child(profile_xp_label)
    var profile_button := _button("ПРОФИЛЬ", "PROFILE", false)
    profile_button.custom_minimum_size = Vector2(88, 40)
    profile_button.pressed.connect(func(): section_selected.emit("profile"))
    row.add_child(profile_button)
    _refresh_player_identity()

func _refresh_player_identity() -> void:
    if not is_instance_valid(profile_rank_label):
        return
    var progression := get_node_or_null("/root/BlackTide/ProgressionSystem")
    var level := int(progression.get("level")) if progression else 1
    var xp := int(progression.get("xp")) if progression else 0
    var xp_needed := Economy.xp_next(level)
    var rank := "RECRUIT"
    if level >= 50:
        rank = "LEGEND"
    elif level >= 35:
        rank = "ELITE"
    elif level >= 20:
        rank = "VETERAN"
    elif level >= 10:
        rank = "SPECIALIST"
    profile_rank_label.text = "%s  /  УРОВЕНЬ %02d" % [rank, level]
    profile_xp_bar.max_value = xp_needed
    profile_xp_bar.value = xp % xp_needed
    profile_xp_label.text = "%d / %d XP  •  PLAYER PROFILE" % [xp % xp_needed, xp_needed]

func _build_mission_intel() -> void:
    var card := PanelContainer.new()
    card.name = "MissionIntelCard"
    card.anchor_left = 0.72
    card.anchor_top = 0.17
    card.anchor_right = 0.965
    card.anchor_bottom = 0.69
    card.add_theme_stylebox_override("panel", _panel_style(Color(0.018, 0.052, 0.075, 0.91), Color("#426273"), 12))
    add_child(card)
    var content := VBoxContainer.new()
    content.add_theme_constant_override("separation", 8)
    card.add_child(content)
    var eyebrow := Label.new()
    eyebrow.text = "ОПЕРАЦИОННЫЙ ЦЕНТР  /  BRIEFING"
    eyebrow.add_theme_font_size_override("font_size", 10)
    eyebrow.add_theme_color_override("font_color", CYAN)
    content.add_child(eyebrow)
    var heading := Label.new()
    heading.text = "ТАКТИЧЕСКАЯ ОПЕРАЦИЯ"
    heading.add_theme_font_size_override("font_size", 20)
    heading.add_theme_color_override("font_color", WHITE)
    content.add_child(heading)
    var map_caption := Label.new()
    map_caption.text = "ЛОКАЦИЯ"
    map_caption.add_theme_font_size_override("font_size", 9)
    map_caption.add_theme_color_override("font_color", CYAN)
    content.add_child(map_caption)
    map_picker = OptionButton.new()
    map_picker.custom_minimum_size = Vector2(0, 34)
    map_picker.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    var map_index := 0
    for map_info in MapCatalog.all_maps():
        map_picker.add_item(str(map_info.name))
        map_picker.set_item_metadata(map_index, str(map_info.id))
        if str(map_info.id) == selected_map_id:
            map_picker.select(map_index)
        map_index += 1
    map_picker.item_selected.connect(func(index: int):
        selected_map_id = str(map_picker.get_item_metadata(index))
        _refresh_mission_intel()
        _refresh_map_preview()
    )
    _style_option(map_picker)
    var location_row := HBoxContainer.new()
    location_row.add_theme_constant_override("separation", 6)
    location_row.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    location_row.add_child(map_picker)
    var map_button := _button("КАРТА", "LOCATION_MAP", false)
    map_button.name = "LocationMapButton"
    map_button.custom_minimum_size = Vector2(82, 34)
    map_button.pressed.connect(_open_location_map)
    location_row.add_child(map_button)
    content.add_child(location_row)
    _build_location_map_dialog()
    var mode_caption := Label.new()
    mode_caption.text = "РЕЖИМ"
    mode_caption.add_theme_font_size_override("font_size", 9)
    mode_caption.add_theme_color_override("font_color", CYAN)
    content.add_child(mode_caption)
    mode_picker = OptionButton.new()
    mode_picker.custom_minimum_size = Vector2(0, 34)
    mode_picker.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    var modes := [
        ["team_deathmatch", "КОМАНДНЫЙ БОЙ"], ["demolition", "ЗАКЛАДКА / 5 НА 5"],
        ["capture", "ЗАХВАТ ТОЧЕК"], ["free_for_all", "КАЖДЫЙ ЗА СЕБЯ"],
        ["arms_race", "ГОНКА ВООРУЖЕНИЙ"], ["sniper_duel", "СНАЙПЕРСКАЯ ДУЭЛЬ"],
        ["knife_fight", "НА НОЖАХ"], ["shlyuz_extraction", "ЭВАКУАЦИЯ ШЛЮЗ"]
    ]
    for mode in modes:
        mode_picker.add_item(str(mode[1]))
        mode_picker.set_item_metadata(mode_picker.item_count - 1, str(mode[0]))
    mode_picker.select(0)
    mode_picker.item_selected.connect(func(index: int):
        selected_mode = str(mode_picker.get_item_metadata(index))
        _play_tactical_ui_audio()
    )
    _style_option(mode_picker)
    content.add_child(mode_picker)
    mission_map_label = Label.new()
    mission_map_label.text = "SECTOR 01  /  HARBOR"
    mission_map_label.add_theme_font_size_override("font_size", 15)
    mission_map_label.add_theme_color_override("font_color", AMBER)
    content.add_child(mission_map_label)
    mission_mode_label = Label.new()
    mission_mode_label.text = "TEAM DEATHMATCH  •  5 VS 5"
    mission_mode_label.add_theme_font_size_override("font_size", 11)
    mission_mode_label.add_theme_color_override("font_color", MUTED)
    content.add_child(mission_mode_label)
    mission_map_brief_label = Label.new()
    mission_map_brief_label.name = "MissionMapTacticalBrief"
    mission_map_brief_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
    mission_map_brief_label.custom_minimum_size.y = 68
    mission_map_brief_label.add_theme_font_size_override("font_size", 11)
    mission_map_brief_label.add_theme_color_override("font_color", MUTED)
    content.add_child(mission_map_brief_label)
    var line := HSeparator.new()
    content.add_child(line)
    mission_objective_label = Label.new()
    mission_objective_label.text = "ЗАДАЧА: УСТРАНИТЬ ПРОТИВНИКА И ОБЕСПЕЧИТЬ ПРЕВОСХОДСТВО ОТРЯДА."
    mission_objective_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
    mission_objective_label.custom_minimum_size.y = 48
    mission_objective_label.add_theme_font_size_override("font_size", 12)
    mission_objective_label.add_theme_color_override("font_color", WHITE)
    content.add_child(mission_objective_label)
    var status := Label.new()
    status.text = "●  БОЕВАЯ СЕССИЯ ГОТОВА"
    status.add_theme_font_size_override("font_size", 10)
    status.add_theme_color_override("font_color", CYAN)
    content.add_child(status)
    _refresh_mission_intel()


func _build_location_map_dialog() -> void:
    map_preview_dialog = AcceptDialog.new()
    map_preview_dialog.name = "LocationTacticalMapDialog"
    map_preview_dialog.title = "ТАКТИЧЕСКАЯ КАРТА ЛОКАЦИИ"
    map_preview_dialog.min_size = Vector2i(620, 610)
    map_preview_dialog.exclusive = true
    add_child(map_preview_dialog)
    var layout := VBoxContainer.new()
    layout.custom_minimum_size = Vector2(580, 520)
    layout.add_theme_constant_override("separation", 10)
    map_preview_dialog.add_child(layout)
    var tactical_map := TacticalMapPreview.new()
    tactical_map.name = "SelectedLocationTacticalMap"
    tactical_map.map_id = selected_map_id
    tactical_map.custom_minimum_size = Vector2(560, 270)
    layout.add_child(tactical_map)
    map_preview_body = RichTextLabel.new()
    map_preview_body.name = "LocationMapBriefing"
    map_preview_body.bbcode_enabled = true
    map_preview_body.fit_content = true
    map_preview_body.scroll_active = true
    map_preview_body.size_flags_vertical = Control.SIZE_EXPAND_FILL
    map_preview_body.add_theme_color_override("default_color", WHITE)
    layout.add_child(map_preview_body)
    _refresh_map_preview()

func _open_location_map() -> void:
    _refresh_map_preview()
    if is_instance_valid(map_preview_dialog):
        map_preview_dialog.popup_centered()

func _refresh_map_preview() -> void:
    if not is_instance_valid(map_preview_body):
        return
    var map_info: Dictionary = MapCatalog.get_map(selected_map_id)
    var intel: Dictionary = MapCatalog.get_intel(selected_map_id)
    var title_text := str(map_info.get("name", selected_map_id)).to_upper()
    var map_kind := str(map_info.get("theme", "operations")).replace("_", " ").to_upper()
    var tactical_map: Control = null
    if is_instance_valid(map_preview_dialog):
        tactical_map = map_preview_dialog.find_child("SelectedLocationTacticalMap", true, false) as Control
    if tactical_map != null:
        tactical_map.set("map_id", selected_map_id)
    map_preview_body.clear()
    map_preview_body.append_text("[font_size=22][color=#25c7d9]%s[/color][/font_size]\n" % title_text)
    map_preview_body.append_text("[color=#f3a544]BLACK TIDE  /  %s  /  SECTOR A — B[/color]\n\n" % map_kind)
    map_preview_body.append_text("[b]ОБСТАНОВКА[/b]\n%s\n\n" % str(intel.get("brief", "")))
    map_preview_body.append_text("[b]МАРШРУТЫ[/b]\n%s\n\n" % str(intel.get("lanes", "")))
    map_preview_body.append_text("[b]ТАКТИЧЕСКИЙ РИСК[/b]\n%s\n\n" % str(intel.get("risk", "")))
    map_preview_body.append_text("[color=#25c7d9]КАРТА ПРИВЯЗАНА К ВЫБРАННОЙ ЛОКАЦИИ. СМЕНИТЕ ЛОКАЦИЮ, ЧТОБЫ ЗАГРУЗИТЬ ЕЁ ОПИСАНИЕ.[/color]")

func _refresh_mission_intel() -> void:
    if not is_instance_valid(mission_map_label):
        return
    var map_name := selected_map_id.replace("_", " ").to_upper()
    if map_picker and map_picker.selected >= 0:
        map_name = map_picker.get_item_text(map_picker.selected).to_upper()
    var mode_name := selected_mode.replace("_", " ").to_upper()
    if mode_picker and mode_picker.selected >= 0:
        mode_name = mode_picker.get_item_text(mode_picker.selected)
    mission_map_label.text = "SECTOR  /  " + map_name
    mission_mode_label.text = mode_name + ("  •  5 VS 5" if selected_mode in ["team_deathmatch", "demolition", "capture"] else "  •  SOLO / TRAINING")
    var intel: Dictionary = MapCatalog.get_intel(selected_map_id)
    if is_instance_valid(mission_map_brief_label):
        mission_map_brief_label.text = str(intel.get("brief","")) + "\nМАРШРУТ: " + str(intel.get("lanes","")) + "\nРИСК: " + str(intel.get("risk",""))
    match selected_mode:
        "demolition":
            mission_objective_label.text = "ЗАДАЧА: ЗАКЛАДКА И ЗАЩИТА ЗАРЯДА. ИЛИ ОБЕЗВРЕЖИВАНИЕ УСТРОЙСТВА ПРОТИВНИКА."
        "capture":
            mission_objective_label.text = "ЗАДАЧА: ЗАХВАТЫВАТЬ И УДЕРЖИВАТЬ КОНТРОЛЬНЫЕ ТОЧКИ."
        "free_for_all":
            mission_objective_label.text = "ЗАДАЧА: ЗАНЯТЬ ПЕРВОЕ МЕСТО ПО КОЛИЧЕСТВУ УСТРАНЕНИЙ."
        "arms_race":
            mission_objective_label.text = "ЗАДАЧА: ПОВЫШАТЬ УРОВЕНЬ ОРУЖИЯ ЗА УСТРАНЕНИЯ И ДОЙТИ ДО ФИНАЛЬНОГО ЭТАПА."
        "sniper_duel":
            mission_objective_label.text = "ЗАДАЧА: ПОБЕДИТЬ В СЕРИИ СНАЙПЕРСКИХ ПРОТИВОСТОЯНИЙ."
        "knife_fight":
            mission_objective_label.text = "ТОЛЬКО НОЖИ: 30 ФРАГОВ ДО ПОБЕДЫ, СКОРОСТЬ +12%."
        "shlyuz_extraction":
            mission_objective_label.text = "СОБИРАЙТЕ ДОБЫЧУ И УДЕРЖИВАЙТЕ ЗОНУ ЭВАКУАЦИИ 10 СЕКУНД."
        _:
            mission_objective_label.text = "ЗАДАЧА: УСТРАНИТЬ ПРОТИВНИКА И ОБЕСПЕЧИТЬ ПРЕВОСХОДСТВО ОТРЯДА."

func _build_scene() -> void:
    var root := Control.new()
    root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    root.mouse_filter = Control.MOUSE_FILTER_IGNORE
    add_child(root)

    var studio := SubViewportContainer.new()
    studio.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    studio.stretch = true
    studio.mouse_filter = Control.MOUSE_FILTER_PASS
    root.add_child(studio)

    viewport = SubViewport.new()
    viewport.name = "LobbyViewport"
    viewport.size = Vector2i(1600, 900)
    viewport.render_target_update_mode = SubViewport.UPDATE_ALWAYS
    viewport.own_world_3d = true
    viewport.msaa_3d = Viewport.MSAA_4X
    studio.add_child(viewport)

    var world := WorldEnvironment.new()
    world.name = "LobbyWorldEnvironment"
    var env := Environment.new()
    var sky := Sky.new()
    var sky_material := ProceduralSkyMaterial.new()
    sky_material.sky_top_color = Color("#263e52")
    sky_material.sky_horizon_color = Color("#87939a")
    sky_material.ground_bottom_color = Color("#111a22")
    sky_material.ground_horizon_color = Color("#343c40")
    sky_material.sun_angle_max = 18.0
    sky_material.use_debanding = true
    sky.sky_material = sky_material
    env.background_mode = Environment.BG_SKY
    env.sky = sky
    env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
    env.ambient_light_energy = 0.48
    # SSAO is unsupported by the Mobile renderer used for Android builds.
    env.ssao_enabled = false
    env.ssao_radius = 2.0
    env.ssao_intensity = 1.25
    env.ssao_power = 1.35
    env.ssao_detail = 0.5
    env.ssao_horizon = 0.06
    env.ssao_sharpness = 0.9
    env.reflected_light_source = Environment.REFLECTION_SOURCE_BG
    env.tonemap_mode = Environment.TONE_MAPPER_ACES
    env.tonemap_exposure = 0.92
    env.tonemap_white = 1.18
    env.glow_enabled = true
    env.glow_intensity = 0.07
    env.glow_strength = 0.48
    env.fog_enabled = true
    env.fog_light_color = Color("#71818a")
    env.fog_density = 0.0015
    world.environment = env
    viewport.add_child(world)

    var stage := Node3D.new()
    stage.name = "BLACK_TIDE_Operator_Stage"
    viewport.add_child(stage)

    _box(stage, "StageFloor", Vector3(0, -0.18, 0), Vector3(34, 0.36, 28), Color("#26343b"), 0.88, 0.22)
    # Authored modular hangar set: open fjord gate, port silhouettes, service bay, drone, supply and tactical displays.
    HangarSetDressing.build(stage)

    _box(stage, "StageFrontEdge", Vector3(0, 0.04, 7.0), Vector3(18, 0.035, 0.06), Color("#526b76"), 0.4, 0.25)

    var platform := MeshInstance3D.new()
    platform.name = "OperatorTurntable"
    var disc := CylinderMesh.new()
    disc.top_radius = 2.35
    disc.bottom_radius = 2.5
    disc.height = 0.22
    disc.radial_segments = 64
    platform.mesh = disc
    platform.position = Vector3(0, 0.02, 0)
    var platform_mat := StandardMaterial3D.new()
    platform_mat.albedo_color = Color("#1b303c")
    platform_mat.metallic = 0.72
    platform_mat.roughness = 0.3
    platform.material_override = platform_mat
    stage.add_child(platform)

    var ring := MeshInstance3D.new()
    ring.name = "TurntableAccent"
    var torus := TorusMesh.new()
    torus.inner_radius = 2.32
    torus.outer_radius = 2.39
    torus.rings = 48
    torus.ring_segments = 12
    ring.mesh = torus
    ring.position = Vector3(0, 0.16, 0)
    var ring_mat := StandardMaterial3D.new()
    ring_mat.albedo_color = CYAN
    ring_mat.emission_enabled = true
    ring_mat.emission = CYAN
    ring_mat.emission_energy_multiplier = 1.35
    ring.material_override = ring_mat
    stage.add_child(ring)

    var key_light := SpotLight3D.new()
    key_light.name = "KeyLight"
    key_light.position = Vector3(-4.2, 8.5, 3.0)
    key_light.light_color = Color("#d8f3ff")
    key_light.light_energy = 5.2
    key_light.spot_range = 22.0
    key_light.spot_angle = 52.0
    key_light.shadow_enabled = true
    key_light.shadow_blur = 0.7
    stage.add_child(key_light)
    key_light.basis = Basis.looking_at(Vector3(0, 1.0, 0) - key_light.position, Vector3.UP)

    var rim_light := SpotLight3D.new()
    rim_light.name = "RimLight"
    rim_light.position = Vector3(4.5, 6.8, -5.0)
    rim_light.light_color = CYAN
    rim_light.light_energy = 4.2
    rim_light.spot_range = 18.0
    rim_light.spot_angle = 48.0
    rim_light.shadow_enabled = false
    stage.add_child(rim_light)
    rim_light.basis = Basis.looking_at(Vector3(0, 1.3, 0) - rim_light.position, Vector3.UP)

    var warm_rim_light := SpotLight3D.new()
    warm_rim_light.name = "WarmRimLight"
    warm_rim_light.position = Vector3(-4.8, 5.4, -3.2)
    warm_rim_light.light_color = Color("#ffb35c")
    warm_rim_light.light_energy = 3.1
    warm_rim_light.spot_range = 15.0
    warm_rim_light.spot_angle = 38.0
    warm_rim_light.shadow_enabled = false
    stage.add_child(warm_rim_light)
    warm_rim_light.basis = Basis.looking_at(Vector3(0, 1.35, 0) - warm_rim_light.position, Vector3.UP)

    var face_key_light := OmniLight3D.new()
    face_key_light.name = "FaceKeyLight"
    face_key_light.position = Vector3(-1.35, 2.45, 1.85)
    face_key_light.light_color = Color("#ffd0a0")
    face_key_light.light_energy = 1.65
    face_key_light.omni_range = 7.5
    face_key_light.shadow_enabled = true
    face_key_light.shadow_blur = 0.8
    stage.add_child(face_key_light)

    var warm_light := OmniLight3D.new()
    warm_light.position = Vector3(8.0, 3.0, 3.0)
    warm_light.light_color = Color("#ffb35c")
    warm_light.light_energy = 2.2
    warm_light.omni_range = 11.0
    stage.add_child(warm_light)

    var fill_light := DirectionalLight3D.new()
    fill_light.rotation_degrees = Vector3(-28, -24, 0)
    fill_light.light_color = Color("#9bbdd0")
    fill_light.light_energy = 0.82
    fill_light.shadow_enabled = true
    fill_light.shadow_blur = 0.65
    fill_light.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_4_SPLITS
    fill_light.directional_shadow_max_distance = 70.0
    fill_light.directional_shadow_split_1 = 0.08
    fill_light.directional_shadow_split_2 = 0.22
    fill_light.directional_shadow_split_3 = 0.5
    stage.add_child(fill_light)

    customizer = OperatorCustomizer.new()
    customizer.name = "LobbyOperatorCustomizer"
    customizer.position = Vector3(0, 0.16, 0)
    customizer.rotation.y = yaw
    customizer.scale = Vector3.ONE * 1.12
    stage.add_child(customizer)
    var operator_skeleton := customizer.find_child("OperatorSkeleton", true, false) as Skeleton3D
    if operator_skeleton != null:
        lobby_weapon_mount = BoneAttachment3D.new()
        lobby_weapon_mount.name = "LobbyWeaponMount"
        lobby_weapon_mount.bone_name = "right_hand"
        operator_skeleton.add_child(lobby_weapon_mount)
    operator = customizer
    var lobby_animator := customizer.find_child("OperatorRigAnimator", true, false)
    if lobby_animator and lobby_animator.has_method("set_motion_state"):
        lobby_animator.call("set_motion_state","aim")

    lobby_camera = Camera3D.new()
    lobby_camera.name = "LobbyOperatorLookCamera"
    lobby_camera.position = Vector3(0.15, 2.55, 8.7)
    lobby_camera.fov = 39.0
    lobby_camera.current = true
    viewport.add_child(lobby_camera)
    lobby_camera.basis = Basis.looking_at(Vector3(0, 1.12, -0.05) - lobby_camera.position, Vector3.UP)
    _configure_lobby_facial_controller()

    studio.gui_input.connect(_on_studio_input)

func _box(parent: Node3D, label: String, at: Vector3, dimensions: Vector3, color: Color, roughness: float = 0.72, metallic: float = 0.2, glow: bool = false) -> void:
    var mesh_instance := MeshInstance3D.new()
    mesh_instance.name = label
    var mesh := BoxMesh.new()
    mesh.size = dimensions
    mesh_instance.mesh = mesh
    var material := StandardMaterial3D.new()
    material.albedo_color = color
    material.metallic = metallic
    material.roughness = roughness
    if glow:
        material.emission_enabled = true
        material.emission = color
        material.emission_energy_multiplier = 1.2
    mesh_instance.material_override = material
    mesh_instance.position = at
    parent.add_child(mesh_instance)

func _build_ui() -> void:
    var shade := ColorRect.new()
    shade.color = Color(0.025, 0.04, 0.055, 0.10)
    shade.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    shade.mouse_filter = Control.MOUSE_FILTER_IGNORE
    add_child(shade)

    var top_brand := VBoxContainer.new()
    top_brand.anchor_left = 0.36
    top_brand.anchor_top = 0.025
    top_brand.anchor_right = 0.68
    top_brand.anchor_bottom = 0.13
    top_brand.add_theme_constant_override("separation", 0)
    add_child(top_brand)

    var title := Label.new()
    title.text = "BLACK TIDE"
    title.add_theme_font_size_override("font_size", 39)
    title.add_theme_color_override("font_color", WHITE)
    title.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.8))
    title.add_theme_constant_override("shadow_offset_x", 2)
    title.add_theme_constant_override("shadow_offset_y", 2)
    top_brand.add_child(title)

    var subtitle := Label.new()
    subtitle.text = "SPECIAL OPERATIONS  /  SEASON 01"
    subtitle.add_theme_font_size_override("font_size", 14)
    subtitle.add_theme_color_override("font_color", CYAN)
    top_brand.add_child(subtitle)

    network_status_label = Label.new()
    network_status_label.name = "NetworkStatus"
    network_status_label.text = "OFFLINE  /  ЛОКАЛЬНЫЙ БОЙ С БОТАМИ"
    network_status_label.add_theme_font_size_override("font_size", 13)
    network_status_label.add_theme_color_override("font_color", AMBER)
    top_brand.add_child(network_status_label)

    var wallet_panel := PanelContainer.new()
    wallet_panel.anchor_left = 0.72
    wallet_panel.anchor_top = 0.035
    wallet_panel.anchor_right = 0.965
    wallet_panel.anchor_bottom = 0.13
    wallet_panel.add_theme_stylebox_override("panel", _panel_style(PANEL, CYAN, 10))
    add_child(wallet_panel)

    var wallet_row := HBoxContainer.new()
    wallet_row.alignment = BoxContainer.ALIGNMENT_CENTER
    wallet_row.add_theme_constant_override("separation", 22)
    wallet_panel.add_child(wallet_row)

    wallet_label = Label.new()
    wallet_label.text = "CREDITS  0       GOLD  0"
    wallet_label.add_theme_font_size_override("font_size", 17)
    wallet_label.add_theme_color_override("font_color", WHITE)
    wallet_label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    wallet_row.add_child(wallet_label)
    var credits_add := _button("+", "CREDITS", false)
    credits_add.custom_minimum_size = Vector2(38, 42)
    credits_add.pressed.connect(func(): section_selected.emit("store"))
    wallet_row.add_child(credits_add)
    var gold_add := _button("+", "GOLD", false)
    gold_add.custom_minimum_size = Vector2(38, 42)
    gold_add.pressed.connect(func(): section_selected.emit("store"))
    wallet_row.add_child(gold_add)

    var settings_button := _button("⚙", "SETTINGS", false)
    settings_button.name = "SettingsButton"
    settings_button.custom_minimum_size = Vector2(54, 46)
    settings_button.pressed.connect(func(): section_selected.emit("settings"))
    wallet_row.add_child(settings_button)
    var settings_navigation_alias := Button.new()
    settings_navigation_alias.name = "Navigation_settings"
    settings_navigation_alias.text = "НАСТРОЙКИ"
    settings_navigation_alias.visible = false
    settings_navigation_alias.pressed.connect(func(): section_selected.emit("settings"))
    wallet_row.add_child(settings_navigation_alias)

    _build_player_identity()
    _build_mission_intel()

    var operator_card := PanelContainer.new()
    operator_card.name = "OperatorCard"
    operator_card.anchor_left = 0.0
    operator_card.anchor_top = 0.17
    operator_card.anchor_right = 0.0
    operator_card.anchor_bottom = 0.96
    operator_card.offset_left = 20
    operator_card.offset_right = 285
    operator_card.add_theme_stylebox_override("panel", _panel_style(Color(0.018, 0.052, 0.075, 0.88), Color(0.12, 0.36, 0.45, 0.72), 10))
    add_child(operator_card)
    var card_content := VBoxContainer.new()
    card_content.add_theme_constant_override("separation", 3)
    operator_card.add_child(card_content)
    var nav_title := Label.new()
    nav_title.text = "СНАРЯЖЕНИЕ  /  ОРУЖЕЙНАЯ"
    nav_title.add_theme_font_size_override("font_size", 15)
    nav_title.add_theme_color_override("font_color", CYAN)
    card_content.add_child(nav_title)
    var weapon_slots := [
        ["ОСНОВНОЕ","rifle","BT-AR01","ШТУРМОВАЯ ВИНТОВКА"],
        ["ВТОРОЕ","pistol","BT-PT01","ПИСТОЛЕТ"],
        ["ЛЁГКОЕ","grenade","BT-SMG01","СПЕЦИАЛЬНОЕ СНАРЯЖЕНИЕ"],
        ["НОЖИ","blade","BT-BL01","ХОЛОДНОЕ ОРУЖИЕ"]
    ]
    for slot in weapon_slots:
        var slot_data: Dictionary = WeaponCatalog.get_weapon(str(slot[2]))
        var slot_name := str(slot_data.get("name", slot[2]))
        var slot_rarity := str(slot_data.get("rarity","Обычное"))
        var slot_button := _button("▣  " + str(slot[0]) + "\n" + slot_name + "\n" + str(slot[3]) + "  " + _rarity_stars(slot_rarity), "LOADOUT_SLOT", false)
        slot_button.name = "LoadoutSlot_" + str(slot[1])
        slot_button.custom_minimum_size = Vector2(0, 46)
        slot_button.add_theme_font_size_override("font_size", 12)
        slot_button.pressed.connect(func(): section_selected.emit("arsenal"))
        card_content.add_child(slot_button)
    var loadout_title := Label.new()
    loadout_title.text = "ОБЛИК ОПЕРАТИВНИКА"
    loadout_title.add_theme_font_size_override("font_size", 12)
    loadout_title.add_theme_color_override("font_color", AMBER)
    card_content.add_child(loadout_title)
    info = Label.new()
    info.name = "SelectedLoadoutInfo"
    info.text = "BT-AR01  /  ТАКТИЧЕСКИЙ КОМПЛЕКТ"
    info.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
    info.add_theme_font_size_override("font_size", 12)
    info.add_theme_color_override("font_color", WHITE)
    card_content.add_child(info)
    var loadout_row := GridContainer.new()
    loadout_row.columns = 2
    loadout_row.add_theme_constant_override("h_separation", 5)
    loadout_row.add_theme_constant_override("v_separation", 5)
    card_content.add_child(loadout_row)
    _cycle_button(loadout_row, "ГОЛОВА", "mask")
    _cycle_button(loadout_row, "БРОНЯ", "vest")
    _cycle_button(loadout_row, "ПЕРЧАТКИ", "glove")
    _cycle_button(loadout_row, "КОСТЮМ", "outfit")
    var kit_row := GridContainer.new()
    kit_row.columns = 5
    kit_row.add_theme_constant_override("h_separation", 4)
    card_content.add_child(kit_row)
    for kit_index in range(5):
        var kit_button := _button(str(kit_index + 1), "KIT", kit_index == 0)
        kit_button.name = "LoadoutKit_" + str(kit_index + 1)
        kit_button.tooltip_text = "КОМПЛЕКТ " + str(kit_index + 1)
        kit_button.custom_minimum_size = Vector2(42, 32)
        kit_button.add_theme_font_size_override("font_size", 11)
        kit_button.pressed.connect(_select_kit.bind(kit_index))
        kit_row.add_child(kit_button)
    var nav_title_bar := Label.new()
    nav_title_bar.text = "РАЗДЕЛЫ ОПЕРАЦИОННОГО ЦЕНТРА"
    nav_title_bar.add_theme_font_size_override("font_size", 10)
    nav_title_bar.add_theme_color_override("font_color", CYAN)
    card_content.add_child(nav_title_bar)
    var nav_grid := GridContainer.new()
    nav_grid.name = "PrimaryNavigation"
    nav_grid.columns = 2
    nav_grid.add_theme_constant_override("h_separation", 4)
    nav_grid.add_theme_constant_override("v_separation", 4)
    card_content.add_child(nav_grid)
    var navigation_entries := [
        ["ОПЕРАТИВНИК", "profile"],
        ["АРСЕНАЛ", "arsenal"],
        ["ЭКИПИРОВКА", "equipment"],
        ["МАСТЕРСТВО", "mastery"],
        ["ПУТЬ К СЛАВЕ", "glory"],
        ["МАГАЗИН", "store"]
    ]
    for entry in navigation_entries:
        var tab_button := _button(str(entry[0]), "SIDE_NAV", false)
        tab_button.name = "Navigation_" + str(entry[1])
        tab_button.custom_minimum_size = Vector2(0, 29)
        tab_button.add_theme_font_size_override("font_size", 10)
        tab_button.pressed.connect(func(): section_selected.emit(str(entry[1])))
        nav_grid.add_child(tab_button)

    var battle_panel := PanelContainer.new()
    battle_panel.anchor_left = 0.72
    battle_panel.anchor_top = 0.76
    battle_panel.anchor_right = 0.965
    battle_panel.anchor_bottom = 0.97
    battle_panel.add_theme_stylebox_override("panel", _panel_style(Color(0.025, 0.065, 0.09, 0.95), AMBER, 12))
    add_child(battle_panel)

    var battle_content := VBoxContainer.new()
    battle_content.alignment = BoxContainer.ALIGNMENT_CENTER
    battle_content.add_theme_constant_override("separation", 6)
    battle_panel.add_child(battle_content)

    var battle_hint := Label.new()
    battle_hint.text = "ОТРЯД ГОТОВ  •  5 × 5"
    battle_hint_label = battle_hint
    battle_hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
    battle_hint.add_theme_font_size_override("font_size", 12)
    battle_hint.add_theme_color_override("font_color", MUTED)
    battle_content.add_child(battle_hint)

    var battle_button := _button("НАЧАТЬ ОПЕРАЦИЮ", "BATTLE", true)
    battle_button.name = "BattleButton"
    battle_button.custom_minimum_size = Vector2(0, 68)
    battle_button.add_theme_font_size_override("font_size", 23)
    battle_button.pressed.connect(_open_mode_selection)
    battle_content.add_child(battle_button)

    var rotate_hint := Label.new()
    rotate_hint.text = "ПРОВЕДИТЕ ПО ОПЕРАТИВНИКУ, ЧТОБЫ ПОВЕРНУТЬ"
    rotate_hint.anchor_left = 0.25
    rotate_hint.anchor_top = 0.84
    rotate_hint.anchor_right = 0.70
    rotate_hint.anchor_bottom = 0.89
    rotate_hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
    rotate_hint.add_theme_font_size_override("font_size", 12)
    rotate_hint.add_theme_color_override("font_color", MUTED)
    rotate_hint.mouse_filter = Control.MOUSE_FILTER_IGNORE
    add_child(rotate_hint)
    _build_right_loadout()
    _build_mode_selection_screen()


func _build_right_loadout() -> void:
    var legacy_brief := find_child("MissionIntelCard", true, false) as Control
    if legacy_brief != null:
        legacy_brief.visible = false
    var panel := PanelContainer.new()
    panel.name = "RightLoadoutPanel"
    panel.anchor_left = 0.72
    panel.anchor_top = 0.17
    panel.anchor_right = 0.965
    panel.anchor_bottom = 0.70
    panel.add_theme_stylebox_override("panel", _panel_style(Color(0.018, 0.052, 0.075, 0.94), Color("#426273"), 12))
    add_child(panel)
    var column := VBoxContainer.new()
    column.add_theme_constant_override("separation", 8)
    panel.add_child(column)
    var title := Label.new()
    title.text = "БОЕВАЯ ЭКИПИРОВКА"
    title.add_theme_font_size_override("font_size", 17)
    title.add_theme_color_override("font_color", CYAN)
    column.add_child(title)
    var gear_entries := [["СПЕЦИАЛИЗАЦИЯ","МЕДИК / ПОДДЕРЖКА","mastery"],["ГОЛОВА","ШЛЕМ BT-04","mask"],["БРОНЕЖИЛЕТ","МОДУЛЬНЫЙ BT-V2","vest"],["ПЕРЧАТКИ","УСИЛЕННЫЕ BT-G1","glove"]]
    for entry in gear_entries:
        var row := _button(str(entry[0]) + "\n" + str(entry[1]), "GEAR_SLOT", false)
        row.custom_minimum_size = Vector2(0, 48)
        row.add_theme_font_size_override("font_size", 12)
        var target := str(entry[2])
        if target == "mastery":
            row.pressed.connect(func(): section_selected.emit("mastery"))
        else:
            row.pressed.connect(_focus_gear.bind(target))
        column.add_child(row)
    var reset_view := _button("ОБЗОР ОПЕРАТИВНИКА", "GEAR_RESET", false)
    reset_view.custom_minimum_size = Vector2(0, 40)
    reset_view.pressed.connect(_focus_gear.bind("full"))
    column.add_child(reset_view)
    var consumables := Label.new()
    consumables.text = "РАСХОДНИКИ  /  03"
    consumables.add_theme_font_size_override("font_size", 12)
    consumables.add_theme_color_override("font_color", AMBER)
    column.add_child(consumables)
    var utility_row := HBoxContainer.new()
    utility_row.add_theme_constant_override("separation", 5)
    column.add_child(utility_row)
    for item in ["ОСКОЛОЧНАЯ","ДЫМОВАЯ","МЕД-СТИМ"]:
        var utility := _button(item, "UTILITY", false)
        utility.custom_minimum_size = Vector2(0, 42)
        utility.add_theme_font_size_override("font_size", 11)
        utility_row.add_child(utility)

func _rarity_stars(rarity: String) -> String:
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

func _select_kit(index: int) -> void:
    if index < 0 or index > 2:
        return
    var state := get_node_or_null("/root/BlackTideGameState")
    if state != null and state.has_method("select_loadout"):
        if not bool(state.call("select_loadout", index)):
            return
        var saved: Dictionary = state.get("equipped_loadout")
        weapon_index = _find_catalog_index(weapons, str(saved.get("weapon","BT-AR01")))
        mask_index = _find_catalog_index(masks, str(saved.get("mask","mask_default")))
        glove_index = _find_catalog_index(gloves, str(saved.get("glove","glove_01")))
        outfit_index = _find_catalog_index(outfits, str(saved.get("outfit","tactical_default")))
        vest_index = _find_catalog_index(vests, str(saved.get("vest","vest_01")))
    _refresh_loadout()

func _build_mode_selection_screen() -> void:
    mode_screen = Control.new()
    mode_screen.name = "BattleModeSelection"
    mode_screen.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    mode_screen.visible = false
    mode_screen.mouse_filter = Control.MOUSE_FILTER_STOP
    var backdrop := ColorRect.new()
    backdrop.color = Color(0.018, 0.035, 0.052, 0.985)
    backdrop.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    mode_screen.add_child(backdrop)
    var root := VBoxContainer.new()
    root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    root.offset_left = 30
    root.offset_top = 20
    root.offset_right = -30
    root.offset_bottom = -20
    root.add_theme_constant_override("separation", 12)
    root.add_theme_constant_override("margin_left", 30)
    root.add_theme_constant_override("margin_right", 30)
    root.add_theme_constant_override("margin_top", 22)
    root.add_theme_constant_override("margin_bottom", 20)
    mode_screen.add_child(root)
    var header := HBoxContainer.new()
    root.add_child(header)
    var back := _button("← НАЗАД", "BACK", false)
    back.custom_minimum_size = Vector2(150, 48)
    back.pressed.connect(func(): mode_screen.visible = false)
    header.add_child(back)
    var heading := Label.new()
    heading.text = "РЕЖИМЫ БОЯ  /  ВЫБОР ОПЕРАЦИИ"
    heading.add_theme_font_size_override("font_size", 26)
    heading.add_theme_color_override("font_color", WHITE)
    heading.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    heading.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
    header.add_child(heading)
    selected_mode_label = Label.new()
    selected_mode_label.text = "КОМАНДНЫЙ БОЙ  •  5 × 5"
    selected_mode_label.add_theme_font_size_override("font_size", 17)
    selected_mode_label.add_theme_color_override("font_color", AMBER)
    header.add_child(selected_mode_label)
    var mode_scroll := ScrollContainer.new()
    mode_scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_AUTO
    mode_scroll.vertical_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
    mode_scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
    root.add_child(mode_scroll)
    var mode_row := HBoxContainer.new()
    mode_row.add_theme_constant_override("separation", 12)
    mode_scroll.add_child(mode_row)
    var modes := [
        ["team_deathmatch","КОМАНДНЫЙ БОЙ","05:00","5 × 5","Удерживайте темп и превосходство отряда."],
        ["capture","ЗАХВАТ ТОЧЕК","05:00","5 × 5","Захватывайте и удерживайте контрольные зоны."],
        ["free_for_all","ПРОТИВ ВСЕХ","05:00","СОЛО","Каждый оператор сам за себя."],
        ["knife_fight","НА НОЖАХ","05:00","5 × 5","Только холодное оружие, ускоренный бой и мгновенный респавн."],
        ["arms_race","ГОНКА ВООРУЖЕНИЙ","05:00","FFA","Продвигайтесь по цепочке вооружения."],
        ["sniper_duel","СНАЙПЕРСКАЯ ДУЭЛЬ","05:00","5 × 5","Победите в серии точных перестрелок."],
        ["demolition","БОМБА","01:30","5 × 5","Установите или обезвредьте устройство."],
        ["shlyuz_extraction","ЭВАКУАЦИЯ ШЛЮЗ","07:00","RAID","Собирайте добычу, удерживайте точку и вынесите груз вертолётом."]
    ]
    for entry in modes:
        var card := _button("◈\n" + str(entry[1]) + "\n" + str(entry[3]) + "\n" + str(entry[2]) + "\n" + str(entry[4]), "MODE_CARD", false)
        card.custom_minimum_size = Vector2(245, 270)
        card.add_theme_font_size_override("font_size", 14)
        card.pressed.connect(_select_battle_mode.bind(str(entry[0]), str(entry[1])))
        mode_row.add_child(card)
        mode_cards.append(card)
    var map_header := Label.new()
    map_header.text = "ТАКТИЧЕСКАЯ КАРТА  /  21 ЛОКАЦИЯ"
    map_header.add_theme_font_size_override("font_size", 18)
    map_header.add_theme_color_override("font_color", CYAN)
    root.add_child(map_header)
    var map_scroll := ScrollContainer.new()
    map_scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_AUTO
    map_scroll.vertical_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
    map_scroll.custom_minimum_size.y = 112
    root.add_child(map_scroll)
    var map_row := HBoxContainer.new()
    map_row.add_theme_constant_override("separation", 8)
    map_scroll.add_child(map_row)
    selected_map_intel_label = Label.new()
    selected_map_intel_label.name = "SelectedMapIntel"
    selected_map_intel_label.custom_minimum_size.y = 42
    selected_map_intel_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
    selected_map_intel_label.add_theme_font_size_override("font_size", 13)
    selected_map_intel_label.add_theme_color_override("font_color", MUTED)
    root.add_child(selected_map_intel_label)
    _refresh_selected_map_intel()
    for map_info in MapCatalog.all_maps():
        var map_button := _button("▧  " + str(map_info.name), "MAP_CARD", str(map_info.id) == selected_map_id)
        map_button.custom_minimum_size = Vector2(190, 86)
        map_button.add_theme_font_size_override("font_size", 12)
        map_button.pressed.connect(_select_battle_map.bind(str(map_info.id), str(map_info.name)))
        map_row.add_child(map_button)
        map_cards.append(map_button)
    var footer := HBoxContainer.new()
    footer.alignment = BoxContainer.ALIGNMENT_END
    root.add_child(footer)
    selected_map_label = Label.new()
    selected_map_label.text = "ЛОКАЦИЯ: " + selected_map_id.to_upper()
    selected_map_label.add_theme_font_size_override("font_size", 16)
    selected_map_label.add_theme_color_override("font_color", MUTED)
    selected_map_label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    footer.add_child(selected_map_label)
    var start := _button("В БОЙ!", "BATTLE", true)
    start.custom_minimum_size = Vector2(250, 62)
    start.add_theme_font_size_override("font_size", 24)
    start.pressed.connect(_start_selected_battle)
    footer.add_child(start)
    add_child(mode_screen)

func _open_mode_selection() -> void:
    mode_screen.visible = true
    mode_screen.move_to_front()

func _select_battle_mode(mode_id: String, title: String) -> void:
    selected_mode = mode_id
    selected_mode_label.text = title + "  •  5 × 5"
    _refresh_mission_intel()

func _select_battle_map(map_id: String, title: String) -> void:
    selected_map_id = map_id
    selected_map_label.text = "ЛОКАЦИЯ: " + title.to_upper()
    _refresh_selected_map_intel()
    _refresh_mission_intel()
    _refresh_map_preview()

func _refresh_selected_map_intel() -> void:
    if not is_instance_valid(selected_map_intel_label):
        return
    var intel: Dictionary = MapCatalog.get_intel(selected_map_id)
    selected_map_intel_label.text = "ОБСТАНОВКА: %s  •  МАРШРУТЫ: %s  •  РИСК: %s" % [str(intel.get("brief","")),str(intel.get("lanes","")),str(intel.get("risk",""))]

func _start_selected_battle() -> void:
    mode_screen.visible = false
    var flow := MatchFlowScreens.new()
    flow.name = "BLACK_TIDE_MatchFlow"
    flow.round_ready.connect(func(loadout: Dictionary):
        var game_state := get_node_or_null("/root/BlackTideGameState")
        if is_instance_valid(game_state):
            game_state.call("set_equipped_loadout", loadout)
        section_selected.emit("battle"))
    flow.cancelled.connect(func(): mode_screen.visible = true)
    add_child(flow)
    var weapon_name := "BT-01"
    var weapon_data: Dictionary = {}
    if weapon_index >= 0 and weapon_index < weapons.size():
        weapon_data = weapons[weapon_index].duplicate(true)
        weapon_name = str(weapon_data.get("name", weapon_data.get("id", "BT-01")))
    flow.begin(selected_map_id, weapon_name, weapon_data)

func _panel_style(color: Color, border: Color, radius: int) -> StyleBoxFlat:
    var style := StyleBoxFlat.new()
    style.bg_color = color
    style.border_color = border
    style.set_border_width_all(1)
    style.set_corner_radius_all(mini(radius, 4))
    style.content_margin_left = 10
    style.content_margin_right = 10
    style.content_margin_top = 8
    style.content_margin_bottom = 8
    return style

func _button(caption: String, _role: String, primary: bool) -> Button:
    var button := Button.new()
    button.pressed.connect(_play_tactical_ui_audio)
    button.text = caption
    button.expand_icon = true
    button.add_theme_constant_override("icon_max_width", 28)
    button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    var normal := StyleBoxFlat.new()
    normal.bg_color = Color(0.055, 0.13, 0.17, 0.84) if primary else Color(0.025, 0.075, 0.11, 0.62)
    normal.border_color = Color(0.96, 0.62, 0.25, 0.96) if primary else Color(0.15, 0.72, 0.82, 0.78)
    normal.set_border_width_all(1)
    normal.set_corner_radius_all(3)
    normal.content_margin_left = 9
    normal.content_margin_right = 9
    normal.content_margin_top = 6
    normal.content_margin_bottom = 6
    normal.shadow_color = Color(0.0, 0.0, 0.0, 0.28)
    normal.shadow_size = 2
    normal.shadow_offset = Vector2(0, 3)
    var hover := normal.duplicate() as StyleBoxFlat
    hover.bg_color = Color(0.12, 0.23, 0.27, 0.94) if primary else Color(0.04, 0.19, 0.25, 0.9)
    hover.border_color = WHITE if primary else CYAN
    var pressed := normal.duplicate() as StyleBoxFlat
    pressed.bg_color = Color(0.28, 0.18, 0.09, 0.96) if primary else Color(0.08, 0.24, 0.29, 0.96)
    pressed.border_color = AMBER if primary else CYAN
    pressed.set_border_width_all(2)
    button.add_theme_stylebox_override("normal", normal)
    button.add_theme_stylebox_override("hover", hover)
    button.add_theme_stylebox_override("pressed", pressed)
    button.add_theme_stylebox_override("focus", hover)
    button.add_theme_color_override("font_color", WHITE)
    button.add_theme_color_override("font_hover_color", WHITE)
    button.add_theme_color_override("font_pressed_color", AMBER)
    button.add_theme_font_size_override("font_size", 13 if not primary else 18)
    return button

func _nav_button(parent: HBoxContainer, caption: String, section: String) -> void:
    var button := _button(caption, "NAV", false)
    button.custom_minimum_size = Vector2(105, 50)
    button.pressed.connect(func():
        if section == "more":
            _open_more()
        else:
            section_selected.emit(section)
    )
    parent.add_child(button)

func _style_option(option: OptionButton) -> void:
    var normal := StyleBoxFlat.new()
    normal.bg_color = Color("#102536")
    normal.border_color = Color("#2a7181")
    normal.set_border_width_all(1)
    normal.set_corner_radius_all(6)
    normal.content_margin_left = 10
    normal.content_margin_right = 10
    var hover := normal.duplicate() as StyleBoxFlat
    hover.bg_color = Color("#1b4051")
    option.add_theme_stylebox_override("normal", normal)
    option.add_theme_stylebox_override("hover", hover)
    option.add_theme_stylebox_override("pressed", hover)
    option.add_theme_color_override("font_color", WHITE)
    option.add_theme_color_override("font_hover_color", CYAN)
    option.add_theme_font_size_override("font_size", 13)
    var popup := option.get_popup()
    var popup_panel := StyleBoxFlat.new()
    popup_panel.bg_color = Color("#0b1b29")
    popup_panel.border_color = CYAN
    popup_panel.set_border_width_all(1)
    popup_panel.set_corner_radius_all(6)
    popup.add_theme_stylebox_override("panel", popup_panel)
    popup.add_theme_color_override("font_color", WHITE)
    popup.add_theme_color_override("font_hover_color", Color("#07111b"))
    popup.add_theme_color_override("font_selected_color", CYAN)

func _cycle_button(parent: Container, caption: String, kind: String) -> void:
    var button := Button.new()
    button.text = caption
    button.expand_icon = true
    button.add_theme_constant_override("icon_max_width", 28)
    button.custom_minimum_size = Vector2(0, 34)
    button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    button.add_theme_font_size_override("font_size", 11)
    var style := StyleBoxFlat.new()
    style.bg_color = Color("#132d3d")
    style.border_color = Color("#275d6b")
    style.set_border_width_all(1)
    style.set_corner_radius_all(5)
    button.add_theme_stylebox_override("normal", style)
    button.add_theme_color_override("font_color", MUTED)
    button.pressed.connect(_play_tactical_ui_audio)
    button.pressed.connect(func(): _cycle_loadout(kind))
    parent.add_child(button)

func _open_more() -> void:
    if is_instance_valid(more_dialog):
        more_dialog.queue_free()
    more_dialog = AcceptDialog.new()
    more_dialog.title = "ОПЕРАЦИОННЫЙ ЦЕНТР"
    more_dialog.dialog_text = "Выберите раздел"
    more_dialog.min_size = Vector2i(520, 520)
    var content := VBoxContainer.new()
    content.add_theme_constant_override("separation", 7)
    more_dialog.add_child(content)
    var entries := [
        ["ПРОФИЛЬ", "profile"], ["РЕЙТИНГ", "rating"], ["КОНТРАКТЫ", "contracts"],
        ["СОБЫТИЯ", "events"], ["УЛУЧШЕНИЯ", "upgrades"], ["МАСТЕРСТВО", "mastery"],
        ["ПУТЬ К СЛАВЕ", "glory"], ["МАГАЗИН", "store"], ["БОЕВЫЕ СЕРИИ", "series"],
        ["НАСТРОЙКИ", "settings"]
    ]
    for entry in entries:
        var button := _button(str(entry[0]), "MORE", false)
        button.custom_minimum_size.y = 42
        button.pressed.connect(func():
            more_dialog.hide()
            section_selected.emit(str(entry[1]))
        )
        content.add_child(button)
    add_child(more_dialog)
    more_dialog.popup_centered()

func _on_studio_input(event: InputEvent) -> void:
    if event is InputEventScreenTouch:
        dragging = event.pressed
        last_pointer = event.position
    elif event is InputEventScreenDrag and dragging:
        yaw += (event.position.x - last_pointer.x) * 0.012
        _apply_operator_yaw()
        last_pointer = event.position
    elif event is InputEventMouseButton:
        dragging = event.pressed and event.button_index == MOUSE_BUTTON_LEFT
        last_pointer = event.position
    elif event is InputEventMouseMotion and dragging:
        yaw += event.relative.x * 0.012
        _apply_operator_yaw()

func _configure_lobby_facial_controller() -> void:
    if not is_instance_valid(customizer) or not is_instance_valid(lobby_camera):
        return
    var facial := customizer.find_child("FacialExpressionController", true, false)
    if facial != null:
        if facial.has_method("set_look_target"):
            facial.call("set_look_target", lobby_camera)
        if facial.has_method("set_lobby_expression"):
            facial.call("set_lobby_expression", true)

func _apply_operator_yaw() -> void:
    if is_instance_valid(operator):
        operator.rotation.y = yaw

func _focus_gear(kind: String) -> void:
    if not is_instance_valid(customizer) or not is_instance_valid(lobby_camera):
        return
    var local_target := Vector3(0, 1.12, 0)
    var local_offset := Vector3(0.15, 1.43, 8.7)
    var target_fov := 39.0
    match kind:
        "vest":
            inspection_mode = "armor"
            local_target = Vector3(0.0, 1.34, -0.18)
            local_offset = Vector3(0.0, 0.22, 3.35)
            target_fov = 29.0
        "glove":
            inspection_mode = "gloves"
            local_target = Vector3(0.43, 0.96, -0.24)
            local_offset = Vector3(0.0, 0.08, 2.25)
            target_fov = 25.0
        "mask":
            inspection_mode = "head"
            local_target = Vector3(0.0, 1.91, -0.1)
            local_offset = Vector3(0.0, 0.12, 2.65)
            target_fov = 28.0
        _:
            inspection_mode = "full"
    camera_focus_target = customizer.to_global(local_target)
    var world_offset: Vector3 = customizer.global_transform.basis * local_offset
    if is_instance_valid(camera_tween):
        camera_tween.kill()
    camera_tween = create_tween().set_parallel(true)
    camera_tween.set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
    camera_tween.tween_property(lobby_camera, "position", camera_focus_target + world_offset, 0.48)
    camera_tween.tween_property(lobby_camera, "fov", target_fov, 0.48)
    _orient_lobby_camera()

func _cycle_loadout(kind: String) -> void:
    match kind:
        "mask":
            mask_index = posmod(mask_index + 1, maxi(1, masks.size()))
        "glove":
            glove_index = posmod(glove_index + 1, maxi(1, gloves.size()))
        "weapon":
            weapon_index = posmod(weapon_index + 1, maxi(1, weapons.size()))
        "vest":
            vest_index = posmod(vest_index + 1, maxi(1, vests.size()))
        "outfit":
            outfit_index = posmod(outfit_index + 1, maxi(1, outfits.size()))
        "face_mask":
            if customizer and customizer.has_method("toggle_face_mask"):
                var removed: bool = bool(customizer.call("toggle_face_mask"))
        "face_emotion":
            var expressions := ["Smirk_Lobby", "Brow_Raise", "Brow_Frown", "Snarl_Combat", "Eye_Squint"]
            if customizer and customizer.has_method("set_facial_expression"):
                last_face_expression = expressions[face_emotion_index]
                customizer.call("set_facial_expression", last_face_expression, 0.72)
                face_emotion_index = posmod(face_emotion_index + 1, expressions.size())
    _refresh_loadout()
    if kind in ["vest", "glove", "mask"]:
        _focus_gear(kind)
    elif kind in ["weapon", "outfit"]:
        _focus_gear("full")
    if is_instance_valid(info) and kind == "face_mask":
        var mask_removed := bool(customizer.get("face_mask_removed")) if is_instance_valid(customizer) else false
        info.text = "ЛИЦО ОТКРЫТО  /  МАСКА СНЯТА" if mask_removed else "ТАКТИЧЕСКАЯ МАСКА НАДЕТА"
    elif is_instance_valid(info) and kind == "face_emotion":
        info.text = "FACE PERFORMANCE  /  " + last_face_expression

func _refresh_loadout() -> void:
    if masks.is_empty() or gloves.is_empty() or weapons.is_empty():
        return
    var mask: Dictionary = masks[mask_index]
    var glove: Dictionary = gloves[glove_index]
    var weapon: Dictionary = weapons[weapon_index]
    var outfit_id := str(outfits[outfit_index].get("id", "tactical_default")) if not outfits.is_empty() else "tactical_default"
    var vest_name := str(vests[vest_index].get("name", "Броня")) if not vests.is_empty() else "Броня"
    info.text = "%s  /  %s" % [str(weapon.get("name", weapon.get("id", "BT-AR01"))), vest_name]
    if is_instance_valid(customizer) and customizer.has_method("apply_catalog_loadout"):
        customizer.call("apply_catalog_loadout", mask_index, vest_index, glove_index)
    if is_instance_valid(customizer) and customizer.has_method("apply_costume"):
        customizer.call("apply_costume", outfit_id)
    if is_instance_valid(lobby_weapon):
        lobby_weapon.queue_free()
    if is_instance_valid(customizer):
        lobby_weapon = WeaponBuilder.build(weapon, weapon_index % 6)
        lobby_weapon.name = "SelectedLobbyWeapon"
        lobby_weapon.position = Vector3(-0.03, -0.06, -0.345) if is_instance_valid(lobby_weapon_mount) else Vector3(0.42, 1.08, -0.36)
        lobby_weapon.rotation = Vector3(deg_to_rad(-8), deg_to_rad(90), deg_to_rad(5))
        lobby_weapon.scale = Vector3.ONE * 0.72
        if is_instance_valid(lobby_weapon_mount):
            lobby_weapon_mount.add_child(lobby_weapon)
        else:
            customizer.add_child(lobby_weapon)
    var state := get_node_or_null("/root/BlackTideGameState")
    if state:
        state.unlock_item("masks", str(mask.get("id", "")))
        state.unlock_item("gloves", str(glove.get("id", "")))
        state.unlock_item("weapons", str(weapon.get("id", "")))
        state.call("set_equipped_loadout",{
            "weapon":str(weapon.get("id","BT-AR01")),
            "mask":str(mask.get("id","mask_default")),
            "helmet":str(mask.get("id","mask_default")),
            "glove":str(glove.get("id","glove_01")),
            "outfit":outfit_id,
            "vest":str(vests[vest_index].get("id","vest_01")) if not vests.is_empty() else "vest_01"
        })

func _restore_saved_loadout_indices() -> void:
    var state := get_node_or_null("/root/BlackTideGameState")
    if not is_instance_valid(state):
        return
    var loadout: Dictionary = state.get("equipped_loadout")
    weapon_index = _find_catalog_index(weapons,str(loadout.get("weapon","BT-AR01")))
    mask_index = _find_catalog_index(masks,str(loadout.get("mask","")))
    glove_index = _find_catalog_index(gloves,str(loadout.get("glove","glove_01")))
    outfit_index = _find_catalog_index(outfits,str(loadout.get("outfit","")))
    vest_index = _find_catalog_index(vests,str(loadout.get("vest","vest_01")))

func _find_catalog_index(items: Array[Dictionary], item_id: String) -> int:
    if item_id.is_empty():
        return 0
    for index in range(items.size()):
        if str(items[index].get("id","")) == item_id:
            return index
    return 0

func set_network_status(online: bool) -> void:
    if not is_instance_valid(network_status_label):
        return
    if online:
        network_status_label.text = "ONLINE  /  ОТРЯД ДО 5 НА 5"
        network_status_label.add_theme_color_override("font_color", CYAN)
        if is_instance_valid(battle_hint_label):
            battle_hint_label.text = "СЕТЕВОЙ МАТЧ  •  5 НА 5"
    else:
        network_status_label.text = "OFFLINE  /  ЛОКАЛЬНЫЙ БОЙ С БОТАМИ"
        network_status_label.add_theme_color_override("font_color", AMBER)
        if is_instance_valid(battle_hint_label):
            battle_hint_label.text = "ТРЕНИРОВКА С БОТАМИ  •  БЕЗ СЕТИ"

func _refresh_wallet() -> void:
    if not is_instance_valid(wallet_label):
        return
    var store := get_node_or_null("/root/BlackTide/StoreSystem")
    if store:
        wallet_label.text = "CREDITS  %s       GOLD  %s" % [str(store.get("credits")), str(store.get("gold"))]
    else:
        wallet_label.text = "CREDITS  0       GOLD  0"

func _play_tactical_ui_audio() -> void:
    var audio := get_node_or_null("/root/BlackTide/AudioManager")
    if is_instance_valid(audio):
        audio.call("play_ui_tone", 480.0, 0.075)
