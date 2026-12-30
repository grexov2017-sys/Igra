extends Node3D

const Operator = preload("res://scripts/world/DetailedMeshGenerator.gd")
const MAIN_SCENE := "res://scenes/main.tscn"

var progress := 0.0
var status_label: Label
var progress_bar: ProgressBar
var operators: Array[Node3D] = []
var elapsed := 0.0
var loading_failed := false

func _ready() -> void:
    _build_world()
    _build_overlay()
    _begin_loading()

func _process(delta: float) -> void:
    elapsed += delta
    for index in range(operators.size()):
        var actor: Node3D = operators[index]
        if is_instance_valid(actor):
            actor.rotation.y += delta * (0.12 + float(index) * 0.025)
            actor.position.y = sin(elapsed * 1.25 + float(index)) * 0.025

func _build_world() -> void:
    var env_node := WorldEnvironment.new()
    var env := Environment.new()
    env.background_mode = Environment.BG_COLOR
    env.background_color = Color(0.008, 0.018, 0.032)
    env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
    env.ambient_light_color = Color(0.2, 0.32, 0.48)
    env.ambient_light_energy = 0.55
    env_node.environment = env
    add_child(env_node)

    var floor := MeshInstance3D.new()
    var floor_mesh := PlaneMesh.new()
    floor_mesh.size = Vector2(36, 36)
    floor.mesh = floor_mesh
    var floor_mat := StandardMaterial3D.new()
    floor_mat.albedo_color = Color(0.045, 0.065, 0.075)
    floor_mat.roughness = 0.9
    floor.material_override = floor_mat
    floor.position.y = -0.05
    add_child(floor)

    for index in range(3):
        var spot := SpotLight3D.new()
        spot.position = Vector3(-8.0 + float(index) * 8.0, 7.0, -3.0)
        spot.rotation_degrees = Vector3(-48, 0, 0)
        spot.light_energy = 5.0
        spot.spot_range = 24.0
        spot.spot_angle = 38.0
        add_child(spot)

    var smoke := GPUParticles3D.new()
    smoke.amount = 36
    smoke.lifetime = 5.0
    smoke.position = Vector3(0, 0.8, -5)
    smoke.emitting = true
    var process_material := ParticleProcessMaterial.new()
    process_material.direction = Vector3(0, 1, 0)
    process_material.spread = 32.0
    process_material.initial_velocity_min = 0.15
    process_material.initial_velocity_max = 0.6
    process_material.gravity = Vector3(0, 0.12, 0)
    process_material.scale_min = 0.35
    process_material.scale_max = 1.0
    smoke.process_material = process_material
    var smoke_mesh := SphereMesh.new()
    smoke_mesh.radius = 0.3
    smoke_mesh.height = 0.6
    var smoke_mat := StandardMaterial3D.new()
    smoke_mat.albedo_color = Color(0.25, 0.32, 0.37, 0.18)
    smoke_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
    smoke_mesh.material = smoke_mat
    smoke.draw_pass_1 = smoke_mesh
    add_child(smoke)

    var names := ["ВЕКТОР", "ПРИЗРАК", "СОКОЛ"]
    for index in range(3):
        var operative: Node3D = Operator.make_operator()
        operative.name = names[index]
        operative.position = Vector3((float(index) - 1.0) * 2.1, 0, -1.0)
        operative.rotation.y = PI
        operative.scale = Vector3.ONE * 0.88
        operative.add_to_group("boot_operators")
        add_child(operative)
        operators.append(operative)

        var tag := Label3D.new()
        tag.text = names[index]
        tag.position = Vector3((float(index) - 1.0) * 2.1, 2.25, -1.0)
        tag.billboard = BaseMaterial3D.BILLBOARD_ENABLED
        tag.font_size = 30
        add_child(tag)

    var camera := Camera3D.new()
    camera.position = Vector3(0, 2.7, 9.5)
    camera.look_at(Vector3(0, 1.05, -1.0))
    camera.current = true
    add_child(camera)

    var sun := DirectionalLight3D.new()
    sun.rotation_degrees = Vector3(-36, -25, 0)
    sun.light_energy = 0.7
    add_child(sun)

func _build_overlay() -> void:
    var layer := CanvasLayer.new()
    layer.layer = 20
    add_child(layer)

    var panel := PanelContainer.new()
    panel.anchor_left = 0.12
    panel.anchor_right = 0.88
    panel.anchor_top = 0.78
    panel.anchor_bottom = 0.96
    layer.add_child(panel)

    var layout := VBoxContainer.new()
    panel.add_child(layout)

    var title := Label.new()
    title.text = "BLACK TIDE  /  ТАКТИЧЕСКИЙ СЕКТОР"
    title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
    layout.add_child(title)

    status_label = Label.new()
    status_label.text = "Подготовка оперативников…"
    status_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
    layout.add_child(status_label)

    progress_bar = ProgressBar.new()
    progress_bar.min_value = 0
    progress_bar.max_value = 100
    progress_bar.value = 0
    progress_bar.show_percentage = true
    layout.add_child(progress_bar)

func _begin_loading() -> void:
    status_label.text = "Загрузка игровых ресурсов…"
    var request_error: Error = ResourceLoader.load_threaded_request(MAIN_SCENE, "PackedScene", true)
    if request_error != OK:
        _show_load_error("Не удалось начать загрузку основной сцены: " + error_string(request_error))
        return

    var minimum_display_time := 1.8
    var start_time := Time.get_ticks_msec()
    var load_status := ResourceLoader.THREAD_LOAD_IN_PROGRESS
    var load_progress: Array = [0.0]

    while load_status == ResourceLoader.THREAD_LOAD_IN_PROGRESS:
        await get_tree().process_frame
        load_status = ResourceLoader.load_threaded_get_status(MAIN_SCENE, load_progress)
        var actual_progress := float(load_progress[0]) if not load_progress.is_empty() else 0.0
        var time_progress := clampf(float(Time.get_ticks_msec() - start_time) / 1800.0, 0.0, 1.0)
        progress = maxf(actual_progress * 90.0, time_progress * 12.0)
        progress_bar.value = progress
        status_label.text = "Подготовка BLACK TIDE…  %d%%" % int(progress)

    if load_status != ResourceLoader.THREAD_LOAD_LOADED:
        _show_load_error("Ресурсы основной сцены не загрузились. Код состояния: " + str(load_status))
        return

    var packed_scene := ResourceLoader.load_threaded_get(MAIN_SCENE) as PackedScene
    if packed_scene == null:
        _show_load_error("Основная сцена повреждена или не найдена.")
        return

    var remaining_ms := int(minimum_display_time * 1000.0) - (Time.get_ticks_msec() - start_time)
    if remaining_ms > 0:
        await get_tree().create_timer(float(remaining_ms) / 1000.0).timeout

    progress_bar.value = 100
    status_label.text = "ОПЕРАТИВНИКИ ГОТОВЫ  •  ВХОД В BLACK TIDE"
    print("BLACK TIDE BOOT: MAIN_SCENE_LOADED")
    await get_tree().create_timer(0.25).timeout
    get_tree().change_scene_to_packed(packed_scene)

func _show_load_error(message: String) -> void:
    loading_failed = true
    status_label.text = "ОШИБКА ЗАПУСКА: " + message
    progress_bar.value = 0
    push_error("BLACK TIDE boot: " + message)
