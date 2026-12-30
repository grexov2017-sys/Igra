extends Node3D
const Operator = preload("res://scripts/world/DetailedMeshGenerator.gd")
var progress := 0.0
var status_label: Label
var progress_bar: ProgressBar
var started := false

func _ready() -> void:
    _build_world()
    _build_overlay()
    _load_sequence()

func _build_world() -> void:
    var env_node := WorldEnvironment.new()
    var env := Environment.new()
    env.background_mode = Environment.BG_COLOR
    env.background_color = Color(0.008,0.018,0.032)
    env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
    env.ambient_light_color = Color(0.2,0.32,0.48)
    env.ambient_light_energy = 0.55
    env_node.environment = env
    add_child(env_node)
    var floor := MeshInstance3D.new()
    var floor_mesh := PlaneMesh.new()
    floor_mesh.size = Vector2(36,36)
    floor.mesh = floor_mesh
    var floor_mat := StandardMaterial3D.new()
    floor_mat.albedo_color = Color(0.045,0.065,0.075)
    floor_mat.roughness = 0.9
    floor.material_override = floor_mat
    floor.position.y = -0.05
    add_child(floor)
    for i in range(3):
        var spot := SpotLight3D.new()
        spot.position = Vector3(-8.0+i*8.0,7.0,-3.0)
        spot.rotation_degrees = Vector3(-48,0,0)
        spot.light_energy = 5.0
        spot.spot_range = 24.0
        spot.spot_angle = 38.0
        add_child(spot)
    var smoke := GPUParticles3D.new()
    smoke.amount = 36
    smoke.lifetime = 5.0
    smoke.position = Vector3(0,0.8,-5)
    smoke.emitting = true
    var process := ParticleProcessMaterial.new()
    process.direction = Vector3(0,1,0)
    process.spread = 32.0
    process.initial_velocity_min = 0.15
    process.initial_velocity_max = 0.6
    process.gravity = Vector3(0,0.12,0)
    process.scale_min = 0.35
    process.scale_max = 1.0
    smoke.process_material = process
    var smoke_mesh := SphereMesh.new()
    smoke_mesh.radius = 0.3
    smoke_mesh.height = 0.6
    smoke.draw_pass_1 = smoke_mesh
    var smoke_mat := StandardMaterial3D.new()
    smoke_mat.albedo_color = Color(0.25,0.32,0.37,0.18)
    smoke_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
    smoke.draw_pass_1.surface_set_material(0,smoke_mat)
    add_child(smoke)
    var names := ["ВЕКТОР","ПРИЗРАК","СОКОЛ"]
    for i in range(3):
        var operative := Operator.make_operator()
        operative.name = names[i]
        operative.position = Vector3((i-1)*2.1,0,-1.0)
        operative.rotation.y = PI
        operative.scale = Vector3.ONE*0.88
        add_child(operative)
        var tag := Label3D.new()
        tag.text = names[i]
        tag.position = Vector3((i-1)*2.1,2.25,-1.0)
        tag.billboard = BaseMaterial3D.BILLBOARD_ENABLED
        tag.font_size = 30
        add_child(tag)
    var camera := Camera3D.new()
    camera.position = Vector3(0,2.7,9.5)
    camera.look_at(Vector3(0,1.05,-1.0))
    camera.current = true
    add_child(camera)
    var sun := DirectionalLight3D.new()
    sun.rotation_degrees = Vector3(-36,-25,0)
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
    status_label.text = "Подготовка мобильного рендерера…"
    status_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
    layout.add_child(status_label)
    progress_bar = ProgressBar.new()
    progress_bar.min_value = 0
    progress_bar.max_value = 100
    progress_bar.value = 0
    progress_bar.show_percentage = true
    layout.add_child(progress_bar)

func _load_sequence() -> void:
    var stages := ["Проверка графического устройства","Загрузка тактического сектора","Подготовка оперативников","Инициализация профиля и лобби","Готово"]
    for index in range(stages.size()):
        status_label.text = stages[index]
        for step in range(5):
            await get_tree().process_frame
            progress = (float(index*5+step+1)/25.0)*100.0
            progress_bar.value = progress
        await get_tree().create_timer(0.08).timeout
    if not started:
        started = true
        get_tree().change_scene_to_file("res://scenes/main.tscn")
