extends Node3D

const RigBuilder = preload("res://scripts/player/CharacterRigBuilder.gd")
const WeaponCatalog = preload("res://scripts/weapons/WeaponCatalog.gd")
const WeaponBuilder = preload("res://scripts/weapons/ProceduralWeaponBuilder.gd")
const MAIN_SCENE := "res://scenes/main.tscn"
const CYAN := Color("#25c7d9")
const AMBER := Color("#f3a544")

var progress := 0.0
var status_label: Label
var progress_bar: ProgressBar
var operators: Array[Node3D] = []
var elapsed := 0.0
var loading_failed := false
var retry_button: Button

func _ready() -> void:
    DisplayServer.screen_set_orientation(DisplayServer.SCREEN_LANDSCAPE)
    _build_world()
    _build_overlay()
    _begin_loading()

func _process(delta: float) -> void:
    elapsed += delta
    for index in range(operators.size()):
        var actor: Node3D = operators[index]
        if is_instance_valid(actor):
            actor.rotation.y = PI + sin(elapsed * 0.18 + float(index)) * 0.055
            actor.position.y = sin(elapsed * 1.15 + float(index)) * 0.018

func _build_world() -> void:
    var env_node := WorldEnvironment.new()
    var env := Environment.new()
    env.background_mode = Environment.BG_COLOR
    env.background_color = Color("#06111c")
    env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
    env.ambient_light_color = Color("#6d8b9e")
    env.ambient_light_energy = 0.72
    env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
    env.glow_enabled = true
    env.glow_intensity = 0.24
    env.fog_enabled = true
    env.fog_light_color = Color("#172c39")
    env.fog_density = 0.012
    env_node.environment = env
    add_child(env_node)

    _box("Floor", Vector3(0, -0.18, 0), Vector3(38, 0.36, 30), Color("#101e28"), 0.8, 0.5)
    _box("RearWall", Vector3(0, 5.2, -10.0), Vector3(34, 10.4, 0.5), Color("#102433"), 0.55, 0.5)
    for index in range(7):
        var x := -13.0 + float(index) * 4.3
        _box("Bulkhead_%02d" % index, Vector3(x, 4.7, -9.68), Vector3(3.55, 8.6, 0.12), Color("#172f3e") if index % 2 == 0 else Color("#0c202c"), 0.55, 0.4)
        _box("LightStrip_%02d" % index, Vector3(x, 8.9, -9.55), Vector3(2.4, 0.05, 0.04), CYAN if index % 2 == 0 else AMBER, 0.25, 0.3, true)

    for side in [-1.0, 1.0]:
        _box("SideColumn_%s" % str(side), Vector3(side * 13.5, 4.0, -3.0), Vector3(0.8, 8.0, 1.0), Color("#1b303d"), 0.55, 0.45)
        _box("SideGlow_%s" % str(side), Vector3(side * 13.5, 4.0, -2.45), Vector3(0.055, 5.6, 0.05), CYAN if side < 0 else AMBER, 0.25, 0.3, true)

    var platform := MeshInstance3D.new()
    var disc := CylinderMesh.new()
    disc.top_radius = 2.45
    disc.bottom_radius = 2.55
    disc.height = 0.2
    disc.radial_segments = 64
    platform.mesh = disc
    platform.position.y = 0.03
    var platform_mat := StandardMaterial3D.new()
    platform_mat.albedo_color = Color("#203442")
    platform_mat.metallic = 0.72
    platform_mat.roughness = 0.3
    platform.material_override = platform_mat
    add_child(platform)

    var ring := MeshInstance3D.new()
    var ring_mesh := TorusMesh.new()
    ring_mesh.inner_radius = 2.33
    ring_mesh.outer_radius = 2.4
    ring.mesh = ring_mesh
    ring.position.y = 0.15
    var ring_mat := StandardMaterial3D.new()
    ring_mat.albedo_color = CYAN
    ring_mat.emission_enabled = true
    ring_mat.emission = CYAN
    ring_mat.emission_energy_multiplier = 1.35
    ring.material_override = ring_mat
    add_child(ring)

    var rifle_data: Dictionary = WeaponCatalog.all()[0]
    var operator := RigBuilder.build_operator(0)
    operator.name = "BLACK_TIDE_Operator_Vector"
    operator.position = Vector3(0, 0.14, 0)
    operator.rotation.y = PI
    operator.scale = Vector3.ONE * 1.12
    add_child(operator)
    operators.append(operator)

    var rifle := WeaponBuilder.build(rifle_data, 1)
    rifle.name = "Vector_Rifle"
    rifle.position = Vector3(0.42, 1.08, -0.36)
    rifle.rotation = Vector3(deg_to_rad(-8), deg_to_rad(90), deg_to_rad(5))
    rifle.scale = Vector3.ONE * 0.72
    operator.add_child(rifle)

    var secondary := RigBuilder.build_operator(3)
    secondary.name = "Background_Operator"
    secondary.position = Vector3(-5.4, 0.0, -3.2)
    secondary.rotation.y = PI + 0.12
    secondary.scale = Vector3.ONE * 0.76
    add_child(secondary)
    operators.append(secondary)

    var smoke := GPUParticles3D.new()
    smoke.amount = 30
    smoke.lifetime = 5.5
    smoke.position = Vector3(0, 0.9, -5.5)
    smoke.emitting = true
    var process_material := ParticleProcessMaterial.new()
    process_material.direction = Vector3(0, 1, 0)
    process_material.spread = 28.0
    process_material.initial_velocity_min = 0.12
    process_material.initial_velocity_max = 0.45
    process_material.gravity = Vector3(0, 0.08, 0)
    process_material.scale_min = 0.25
    process_material.scale_max = 0.72
    process_material.color = Color(0.25, 0.42, 0.5, 0.22)
    smoke.process_material = process_material
    var smoke_mesh := SphereMesh.new()
    smoke_mesh.radius = 0.3
    smoke_mesh.height = 0.6
    var smoke_mat := StandardMaterial3D.new()
    smoke_mat.albedo_color = Color(0.25, 0.36, 0.42, 0.18)
    smoke_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
    smoke_mesh.material = smoke_mat
    smoke.draw_pass_1 = smoke_mesh
    add_child(smoke)

    var key := SpotLight3D.new()
    key.position = Vector3(-4.2, 8.5, 3.0)
    key.light_color = Color("#d9f3ff")
    key.light_energy = 7.0
    key.spot_range = 22.0
    key.spot_angle = 52.0
    add_child(key)
    key.basis = Basis.looking_at((Vector3(0, 1.0, 0) - key.position).normalized(), Vector3.UP)

    var rim := SpotLight3D.new()
    rim.position = Vector3(4.5, 6.8, -5.0)
    rim.light_color = CYAN
    rim.light_energy = 8.0
    rim.spot_range = 18.0
    rim.spot_angle = 48.0
    add_child(rim)
    rim.basis = Basis.looking_at((Vector3(0, 1.2, 0) - rim.position).normalized(), Vector3.UP)

    var warm := OmniLight3D.new()
    warm.position = Vector3(8, 3, 3)
    warm.light_color = AMBER
    warm.light_energy = 1.6
    warm.omni_range = 12.0
    add_child(warm)

    var camera := Camera3D.new()
    camera.position = Vector3(0.2, 2.5, 9.0)
    camera.fov = 40.0
    camera.current = true
    add_child(camera)
    camera.basis = Basis.looking_at((Vector3(0, 1.1, -0.2) - camera.position).normalized(), Vector3.UP)

    var sun := DirectionalLight3D.new()
    sun.rotation_degrees = Vector3(-34, -28, 0)
    sun.light_energy = 0.52
    sun.light_color = Color("#b7d2df")
    add_child(sun)

func _box(label: String, at: Vector3, dimensions: Vector3, color: Color, roughness: float = 0.72, metallic: float = 0.2, glow: bool = false) -> void:
    var mesh_instance := MeshInstance3D.new()
    mesh_instance.name = label
    var mesh := BoxMesh.new()
    mesh.size = dimensions
    mesh_instance.mesh = mesh
    var material := StandardMaterial3D.new()
    material.albedo_color = color
    material.roughness = roughness
    material.metallic = metallic
    if glow:
        material.emission_enabled = true
        material.emission = color
        material.emission_energy_multiplier = 1.25
    mesh_instance.material_override = material
    mesh_instance.position = at
    add_child(mesh_instance)

func _build_overlay() -> void:
    var layer := CanvasLayer.new()
    layer.layer = 20
    add_child(layer)

    var brand := VBoxContainer.new()
    brand.anchor_left = 0.055
    brand.anchor_top = 0.065
    brand.anchor_right = 0.5
    brand.anchor_bottom = 0.25
    brand.add_theme_constant_override("separation", 0)
    layer.add_child(brand)

    var title := Label.new()
    title.text = "BLACK TIDE"
    title.add_theme_font_size_override("font_size", 48)
    title.add_theme_color_override("font_color", Color("#edf5f7"))
    brand.add_child(title)

    var subtitle := Label.new()
    subtitle.text = "TACTICAL OPERATIONS  /  SEASON 01"
    subtitle.add_theme_font_size_override("font_size", 14)
    subtitle.add_theme_color_override("font_color", CYAN)
    brand.add_child(subtitle)

    var season := Label.new()
    season.anchor_left = 0.78
    season.anchor_top = 0.09
    season.anchor_right = 0.95
    season.anchor_bottom = 0.15
    season.text = "SEASON 01   •   ONLINE"
    season.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
    season.add_theme_font_size_override("font_size", 13)
    season.add_theme_color_override("font_color", AMBER)
    layer.add_child(season)

    var panel := PanelContainer.new()
    panel.anchor_left = 0.055
    panel.anchor_right = 0.58
    panel.anchor_top = 0.82
    panel.anchor_bottom = 0.96
    var panel_style := StyleBoxFlat.new()
    panel_style.bg_color = Color(0.025, 0.07, 0.1, 0.92)
    panel_style.border_color = Color("#1b6273")
    panel_style.set_border_width_all(1)
    panel_style.set_corner_radius_all(10)
    panel_style.content_margin_left = 18
    panel_style.content_margin_right = 18
    panel_style.content_margin_top = 9
    panel_style.content_margin_bottom = 9
    panel.add_theme_stylebox_override("panel", panel_style)
    layer.add_child(panel)

    var layout := VBoxContainer.new()
    layout.add_theme_constant_override("separation", 5)
    panel.add_child(layout)

    status_label = Label.new()
    status_label.text = "ПОДГОТОВКА ОПЕРАЦИОННОЙ БАЗЫ"
    status_label.add_theme_font_size_override("font_size", 12)
    status_label.add_theme_color_override("font_color", Color("#dce8ed"))
    layout.add_child(status_label)

    progress_bar = ProgressBar.new()
    progress_bar.min_value = 0
    progress_bar.max_value = 100
    progress_bar.value = 0
    progress_bar.show_percentage = true
    progress_bar.custom_minimum_size.y = 9
    var fill := StyleBoxFlat.new()
    fill.bg_color = CYAN
    fill.set_corner_radius_all(5)
    progress_bar.add_theme_stylebox_override("fill", fill)
    var background := StyleBoxFlat.new()
    background.bg_color = Color("#162c38")
    background.set_corner_radius_all(5)
    progress_bar.add_theme_stylebox_override("background", background)
    layout.add_child(progress_bar)

    retry_button = Button.new()
    retry_button.text = "ПОВТОРИТЬ ЗАПУСК"
    retry_button.visible = false
    retry_button.pressed.connect(func():
        get_tree().reload_current_scene()
    )
    var retry_style := StyleBoxFlat.new()
    retry_style.bg_color = AMBER
    retry_style.set_corner_radius_all(6)
    retry_button.add_theme_stylebox_override("normal", retry_style)
    retry_button.add_theme_color_override("font_color", Color("#101923"))
    layout.add_child(retry_button)

func _begin_loading() -> void:
    loading_failed = false
    retry_button.visible = false
    status_label.text = "ЗАГРУЗКА ИГРОВЫХ РЕСУРСОВ"
    var request_error: Error = ResourceLoader.load_threaded_request(MAIN_SCENE, "PackedScene", true)
    if request_error != OK:
        _show_load_error("Не удалось начать загрузку: " + error_string(request_error))
        return

    var minimum_display_time := 2.2
    var start_time := Time.get_ticks_msec()
    var load_status := ResourceLoader.THREAD_LOAD_IN_PROGRESS
    var load_progress: Array = [0.0]

    while load_status == ResourceLoader.THREAD_LOAD_IN_PROGRESS:
        await get_tree().process_frame
        load_status = ResourceLoader.load_threaded_get_status(MAIN_SCENE, load_progress)
        var actual_progress := float(load_progress[0]) if not load_progress.is_empty() else 0.0
        var time_progress := clampf(float(Time.get_ticks_msec() - start_time) / 2200.0, 0.0, 1.0)
        progress = maxf(actual_progress * 94.0, time_progress * 10.0)
        progress_bar.value = progress
        status_label.text = "ЗАГРУЗКА BLACK TIDE  /  %d%%" % int(progress)
        if Time.get_ticks_msec() - start_time > 45000:
            _show_load_error("Загрузка превысила 45 секунд. Проверьте память устройства и повторите запуск.")
            return

    if load_status != ResourceLoader.THREAD_LOAD_LOADED:
        _show_load_error("Основная сцена не загрузилась. Код: " + str(load_status))
        return

    var packed_scene := ResourceLoader.load_threaded_get(MAIN_SCENE) as PackedScene
    if packed_scene == null:
        _show_load_error("Основная сцена повреждена или отсутствует.")
        return

    var remaining_ms := int(minimum_display_time * 1000.0) - (Time.get_ticks_msec() - start_time)
    if remaining_ms > 0:
        await get_tree().create_timer(float(remaining_ms) / 1000.0).timeout

    progress_bar.value = 100
    status_label.text = "ОПЕРАЦИОННАЯ БАЗА ГОТОВА"
    print("BLACK TIDE BOOT: MAIN_SCENE_LOADED")
    await get_tree().create_timer(0.35).timeout
    get_tree().change_scene_to_packed(packed_scene)

func _show_load_error(message: String) -> void:
    loading_failed = true
    status_label.text = "ЗАПУСК НЕ УДАЛСЯ  /  " + message
    progress_bar.value = 0
    retry_button.visible = true
    push_error("BLACK TIDE boot: " + message)
