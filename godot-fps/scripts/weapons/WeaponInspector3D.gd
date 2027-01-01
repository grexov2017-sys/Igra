extends Control
class_name BlackTideWeaponInspector3D
const ThemeHelper = preload("res://scripts/ui/ThemeHelper.gd")
signal weapon_selected(weapon_id: String)
signal equip_requested(weapon_id: String)
signal upgrade_requested(weapon_id: String)
const Catalog = preload("res://scripts/weapons/WeaponCatalog.gd")
const WeaponBuilder = preload("res://scripts/weapons/ProceduralWeaponBuilder.gd")
var selected_id := "bt_ar01"
var yaw := 0.0
var pitch := -0.12
var camera_distance := 3.2
var viewport: SubViewport
var pivot: Node3D
var camera: Camera3D
var touch_points: Dictionary = {}
var pinch_distance := 0.0
var weapon_model: Node3D
var title_label: Label
var stats_label: Label
var rarity_panel: PanelContainer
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
    studio.offset_bottom = -92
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
    env.background_color = Color(0.025,0.04,0.065)
    env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
    env.ambient_light_color = Color(0.42,0.49,0.58)
    env.ambient_light_energy = 0.55
    env.tonemap_mode = Environment.TONE_MAPPER_ACES
    world.environment = env
    viewport.add_child(world)
    pivot = Node3D.new()
    viewport.add_child(pivot)
    camera = Camera3D.new()
    camera.position = Vector3(0,0.2,camera_distance)
    camera.current = true
    pivot.add_child(camera)
    var key := DirectionalLight3D.new()
    key.rotation_degrees = Vector3(-35,-28,0)
    key.light_energy = 1.5
    viewport.add_child(key)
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
    equip_button.name = "EquipInspectedWeapon"
    equip_button.text = "ЭКИПИРОВАТЬ"
    equip_button.pressed.connect(func(): equip_requested.emit(selected_id))
    row.add_child(equip_button)
    var upgrade_button := Button.new()
    upgrade_button.name = "UpgradeInspectedWeapon"
    upgrade_button.text = "УЛУЧШИТЬ"
    upgrade_button.pressed.connect(func(): upgrade_requested.emit(selected_id))
    row.add_child(upgrade_button)
    studio.gui_input.connect(_on_viewport_input)
func show_weapon(weapon_id: String) -> void:
    var data: Dictionary = Catalog.get_weapon(weapon_id)
    if data.is_empty():
        return
    selected_id = weapon_id
    if is_instance_valid(weapon_model):
        weapon_model.queue_free()
    weapon_model = WeaponBuilder.build(data, int(data.get("skin_index", 0)))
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
    weapon_model.scale = Vector3.ONE * 0.72
    pivot.add_child(weapon_model)
    title_label.text = str(data.get("name", weapon_id))
    stats_label.text = "УРОН %d   RPM %d   ТОЧНОСТЬ %d   МОБИЛЬНОСТЬ %d" % [int(data.get("damage", 0)), int(data.get("rpm", 0)), int(data.get("accuracy", 0)), int(data.get("mobility", 0))]
    ThemeHelper.apply_rarity_card(rarity_panel, str(data.get("rarity", "Обычное")))
    weapon_selected.emit(weapon_id)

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
