extends Control
class_name BlackTideGearInspectionStudio3D

const GearCatalog = preload("res://scripts/equipment/GearCatalog.gd")
const ArmorCatalog = preload("res://scripts/equipment/ArmorCatalog.gd")
const OutfitCatalog = preload("res://scripts/equipment/OutfitCatalog.gd")
const GearFactory = preload("res://scripts/equipment/GearMeshFactory.gd")
const RigBuilder = preload("res://scripts/player/CharacterRigBuilder.gd")
const MeshGen = preload("res://scripts/world/DetailedMeshGenerator.gd")
const CATEGORY_IDS: Array[String] = ["armor","gloves","masks","skins","field","special","specialization"]
const CATEGORY_LABELS := {"armor":"БРОНЯ","gloves":"ПЕРЧАТКИ","masks":"МАСКИ","skins":"СКИНЫ","field":"ГРАНАТЫ / МЕДИЦИНА","special":"СПЕЦСРЕДСТВА","specialization":"ЖЕТОНЫ"}

var viewport: SubViewport
var viewport_container: SubViewportContainer
var stage: Node3D
var pivot: Node3D
var camera: Camera3D
var item_list: VBoxContainer
var item_title: Label
var category_buttons: Dictionary = {}
var current_category := "armor"
var current_items: Array[Dictionary] = []
var current_model: Node3D
var dragging := false
var last_pointer := Vector2.ZERO
var camera_distance := 2.7

func _ready() -> void:
    set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    _build_shell()
    _select_category(current_category)

func _build_shell() -> void:
    var backdrop := ColorRect.new()
    backdrop.color = Color(0.008,0.018,0.03,0.985)
    backdrop.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    add_child(backdrop)
    var root := VBoxContainer.new()
    root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    root.add_theme_constant_override("separation",9)
    root.add_theme_constant_override("margin_left",18)
    root.add_theme_constant_override("margin_right",18)
    root.add_theme_constant_override("margin_top",14)
    root.add_theme_constant_override("margin_bottom",14)
    add_child(root)
    var header := HBoxContainer.new()
    root.add_child(header)
    var title := Label.new()
    title.text = "BLACK TIDE  /  3D-СТУДИЯ СНАРЯЖЕНИЯ"
    title.add_theme_font_size_override("font_size",22)
    title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    header.add_child(title)
    var close := Button.new()
    close.text = "ЗАКРЫТЬ"
    close.custom_minimum_size = Vector2(140,46)
    close.pressed.connect(func(): queue_free())
    header.add_child(close)
    var categories := GridContainer.new()
    categories.columns = 4
    categories.add_theme_constant_override("h_separation",6)
    categories.add_theme_constant_override("v_separation",6)
    root.add_child(categories)
    for category_id in CATEGORY_IDS:
        var button := Button.new()
        button.text = str(CATEGORY_LABELS[category_id])
        button.toggle_mode = true
        button.custom_minimum_size = Vector2(0,42)
        button.pressed.connect(_select_category.bind(category_id))
        categories.add_child(button)
        category_buttons[category_id] = button
    var content := HBoxContainer.new()
    content.size_flags_vertical = Control.SIZE_EXPAND_FILL
    content.add_theme_constant_override("separation",10)
    root.add_child(content)
    viewport_container = SubViewportContainer.new()
    viewport_container.name = "GearInspectionViewport"
    viewport_container.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    viewport_container.size_flags_vertical = Control.SIZE_EXPAND_FILL
    viewport_container.mouse_filter = Control.MOUSE_FILTER_STOP
    viewport_container.stretch = true
    viewport_container.gui_input.connect(_on_viewport_input)
    content.add_child(viewport_container)
    viewport = SubViewport.new()
    viewport.size = Vector2i(1024,768)
    viewport.render_target_update_mode = SubViewport.UPDATE_ALWAYS
    viewport.own_world_3d = true
    viewport_container.add_child(viewport)
    stage = Node3D.new()
    stage.name = "InspectionStage"
    viewport.add_child(stage)
    var environment_node := WorldEnvironment.new()
    var environment := Environment.new()
    environment.background_mode = Environment.BG_COLOR
    environment.background_color = Color(0.018,0.035,0.052)
    environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
    environment.ambient_light_color = Color(0.62,0.72,0.82)
    environment.ambient_light_energy = 0.72
    environment_node.environment = environment
    stage.add_child(environment_node)
    var key_light := DirectionalLight3D.new()
    key_light.rotation_degrees = Vector3(-34,-28,0)
    key_light.light_energy = 1.65
    key_light.shadow_enabled = true
    stage.add_child(key_light)
    var fill_light := OmniLight3D.new()
    fill_light.position = Vector3(-2,1.4,2)
    fill_light.light_energy = 1.1
    fill_light.omni_range = 8
    stage.add_child(fill_light)
    pivot = Node3D.new()
    pivot.name = "InspectionPivot"
    stage.add_child(pivot)
    camera = Camera3D.new()
    camera.position = Vector3(0,0.25,camera_distance)
    camera.current = true
    camera.fov = 38
    camera.basis = Basis.looking_at((Vector3(0,0.1,0)-camera.position).normalized(),Vector3.UP)
    stage.add_child(camera)
    var right := VBoxContainer.new()
    right.custom_minimum_size.x = 280
    right.size_flags_vertical = Control.SIZE_EXPAND_FILL
    right.add_theme_constant_override("separation",8)
    content.add_child(right)
    item_title = Label.new()
    item_title.text = "КАТАЛОГ"
    item_title.add_theme_font_size_override("font_size",18)
    right.add_child(item_title)
    var scroll := ScrollContainer.new()
    scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
    right.add_child(scroll)
    item_list = VBoxContainer.new()
    item_list.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    item_list.add_theme_constant_override("separation",6)
    scroll.add_child(item_list)
    var hint := Label.new()
    hint.text = "ПОВОРАЧИВАЙТЕ МОДЕЛЬ ПАЛЬЦЕМ ИЛИ МЫШЬЮ • КОЛЁСИКОМ МЕНЯЕТСЯ МАСШТАБ"
    hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
    hint.add_theme_font_size_override("font_size",12)
    hint.add_theme_color_override("font_color",Color(0.35,0.78,0.86))
    root.add_child(hint)

func _select_category(category_id: String) -> void:
    current_category = category_id
    for key in category_buttons:
        var button := category_buttons[key] as Button
        button.button_pressed = str(key) == category_id
    current_items = _items_for_category(category_id)
    for child in item_list.get_children():
        child.queue_free()
    item_title.text = str(CATEGORY_LABELS.get(category_id,"КАТАЛОГ")) + "  /  " + str(current_items.size())
    for index in range(current_items.size()):
        var item: Dictionary = current_items[index]
        var button := Button.new()
        button.text = str(item.get("name",item.get("id","ПРЕДМЕТ")))
        button.custom_minimum_size.y = 48
        button.pressed.connect(_select_item.bind(index))
        item_list.add_child(button)
    if not current_items.is_empty():
        _select_item(0)
    else:
        _clear_model()

func _items_for_category(category_id: String) -> Array[Dictionary]:
    match category_id:
        "armor":
            return ArmorCatalog.all()
        "gloves":
            return GearCatalog.gloves()
        "masks":
            return GearCatalog.masks()
        "skins":
            return OutfitCatalog.all()
        "field":
            return [
                {"id":"grenade_m67","name":"M67-T  /  ОСКОЛОЧНАЯ","kind":"grenade"},
                {"id":"grenade_smoke","name":"M18  /  ДЫМОВАЯ","kind":"grenade"},
                {"id":"grenade_flash","name":"FLASH  /  ОСЛЕПЛЕНИЕ","kind":"grenade"},
                {"id":"grenade_cryo","name":"CRYO  /  ЗАМОРОЗКА","kind":"grenade"},
                {"id":"medkit_bt","name":"BT-MED  /  АПТЕЧКА","kind":"medical"},
                {"id":"stim_bt","name":"BT-STIM  /  СТИМУЛЯТОР","kind":"medical"}
            ]
        "special":
            return [
                {"id":"radio_bt","name":"BT-RADIO  /  ТАКТИЧЕСКАЯ РАЦИЯ","kind":"radio"},
                {"id":"defuse_bt","name":"BT-DEF  /  НАБОР САПЁРА","kind":"defuse"},
                {"id":"drone_bt","name":"BT-EYE  /  РАЗВЕДДРОН","kind":"drone"},
                {"id":"shield_bt","name":"BT-SHIELD  /  ПОЛЕВОЙ ЩИТ","kind":"shield"}
            ]
        "specialization":
            return [
                {"id":"token_assault","name":"ШТУРМОВИК","kind":"token"},
                {"id":"token_recon","name":"РАЗВЕДЧИК","kind":"token"},
                {"id":"token_marksman","name":"СНАЙПЕР","kind":"token"},
                {"id":"token_support","name":"ПОДДЕРЖКА","kind":"token"},
                {"id":"token_breacher","name":"ПОДРЫВНИК","kind":"token"}
            ]
    return []

func _select_item(index: int) -> void:
    if index < 0 or index >= current_items.size():
        return
    var item: Dictionary = current_items[index]
    _clear_model()
    match current_category:
        "armor": current_model = GearFactory.create_vest(item)
        "gloves": current_model = GearFactory.create_gloves(item)
        "masks": current_model = GearFactory.create_mask(item)
        "skins": current_model = _build_skin(item)
        "field": current_model = _build_field_item(item)
        "special": current_model = _build_special_item(item)
        "specialization": current_model = _build_specialization_token(item)
    if not is_instance_valid(current_model):
        return
    pivot.add_child(current_model)
    var target := Vector3.ZERO
    camera_distance = 2.7
    if current_category == "skins":
        current_model.scale = Vector3.ONE*0.82
        target = Vector3(0,1.05,0)
        camera_distance = 4.2
    elif current_category in ["armor","gloves","masks"]:
        camera_distance = 2.0 if current_category != "armor" else 2.35
    elif current_category == "specialization":
        camera_distance = 1.75
    else:
        camera_distance = 2.25
    camera.position = target+Vector3(0,0.25,camera_distance)
    camera.basis = Basis.looking_at((target-camera.position).normalized(),Vector3.UP)
    pivot.rotation = Vector3.ZERO
    item_title.text = str(item.get("name","ПРЕДМЕТ"))

func _clear_model() -> void:
    for child in pivot.get_children():
        child.queue_free()
    current_model = null

func _build_skin(item: Dictionary) -> Node3D:
    var operator := RigBuilder.build_operator(1)
    var skeleton := operator.find_child("OperatorSkeleton",true,false) as Skeleton3D
    if skeleton != null:
        RigBuilder.apply_costume(skeleton,str(item.get("id","tactical_default")))
    operator.set_meta("inspection_skin_id",str(item.get("id","")))
    return operator

func _build_field_item(item: Dictionary) -> Node3D:
    return _build_medkit(item) if str(item.get("kind","")) == "medical" else _build_grenade(item)

func _build_grenade(item: Dictionary) -> Node3D:
    var root := Node3D.new()
    var seed := absi(hash(str(item.get("id","grenade"))))
    var body_material := MeshGen.material_for("inspection_grenade_%d" % posmod(seed,6),Color(0.09+float(posmod(seed,4))*0.025,0.13,0.11),0.48,0.62)
    var metal := MeshGen.steel_material()
    var body := MeshGen.beveled_block(Vector3(0.25,0.38,0.22),body_material,0.055)
    root.add_child(body)
    MeshGen._cylinder(root,Vector3(0,0.21,0),0.07,0.12,metal,20)
    var cap := MeshGen.beveled_block(Vector3(0.15,0.06,0.14),metal,0.018)
    cap.position.y = 0.24
    root.add_child(cap)
    var lever := MeshGen.beveled_block(Vector3(0.045,0.28,0.035),metal,0.01)
    lever.position = Vector3(0.16,0.02,0)
    root.add_child(lever)
    var pin := MeshGen._cylinder(root,Vector3(0.2,0.12,0),0.018,0.1,metal,12)
    pin.rotation.z = PI*0.5
    var ring := MeshGen._cylinder(root,Vector3(0.24,0.12,0),0.045,0.018,metal,20)
    ring.rotation.z = PI*0.5
    for band_index in range(3):
        var band := MeshGen.beveled_block(Vector3(0.258,0.018,0.23),metal,0.004)
        band.position.y = -0.1+float(band_index)*0.1
        root.add_child(band)
    root.set_meta("inspection_item_id",str(item.get("id","")))
    return root

func _build_medkit(item: Dictionary) -> Node3D:
    var root := Node3D.new()
    var shell := MeshGen.material_for("inspection_medkit_shell",Color(0.72,0.78,0.77),0.38,0.52)
    var red := MeshGen.material_for("inspection_medkit_mark",Color(0.72,0.08,0.07),0.18,0.48)
    var metal := MeshGen.steel_material()
    var case_body := MeshGen.beveled_block(Vector3(0.5,0.34,0.25),shell,0.055)
    root.add_child(case_body)
    var front := MeshGen.beveled_block(Vector3(0.3,0.23,0.025),shell,0.02)
    front.position.z = -0.14
    root.add_child(front)
    var cross_v := MeshGen.beveled_block(Vector3(0.07,0.2,0.035),red,0.008)
    cross_v.position.z = -0.165
    root.add_child(cross_v)
    var cross_h := MeshGen.beveled_block(Vector3(0.2,0.07,0.035),red,0.008)
    cross_h.position.z = -0.166
    root.add_child(cross_h)
    var handle := MeshGen.beveled_block(Vector3(0.22,0.045,0.055),metal,0.012)
    handle.position.y = 0.2
    root.add_child(handle)
    for latch_side in [-1.0,1.0]:
        var latch := MeshGen.beveled_block(Vector3(0.05,0.08,0.025),metal,0.008)
        latch.position = Vector3(latch_side*0.18,0,-0.145)
        root.add_child(latch)
    root.set_meta("inspection_item_id",str(item.get("id","")))
    return root

func _build_special_item(item: Dictionary) -> Node3D:
    var root := Node3D.new()
    var kind := str(item.get("kind","radio"))
    var polymer := MeshGen.material_for("inspection_special_polymer",Color(0.035,0.06,0.075),0.18,0.72)
    var metal := MeshGen.steel_material()
    var screen := MeshGen.glass_material()
    if kind == "drone":
        var hub := MeshGen.beveled_block(Vector3(0.24,0.09,0.2),polymer,0.025)
        root.add_child(hub)
        for side_x in [-1.0,1.0]:
            for side_z in [-1.0,1.0]:
                var arm := MeshGen.beveled_block(Vector3(0.045,0.035,0.34),metal,0.01)
                arm.position = Vector3(side_x*0.17,0,side_z*0.17)
                arm.rotation.y = side_x*side_z*deg_to_rad(38)
                root.add_child(arm)
                MeshGen._cylinder(root,Vector3(side_x*0.31,0.025,side_z*0.31),0.055,0.06,polymer,18)
                var rotor := MeshGen.beveled_block(Vector3(0.32,0.012,0.025),metal,0.004)
                rotor.position = Vector3(side_x*0.31,0.065,side_z*0.31)
                root.add_child(rotor)
    elif kind == "defuse":
        var case_body := MeshGen.beveled_block(Vector3(0.5,0.3,0.28),polymer,0.04)
        root.add_child(case_body)
        var tool := MeshGen.beveled_block(Vector3(0.04,0.48,0.035),metal,0.008)
        tool.position.x = -0.18
        root.add_child(tool)
        var defuse_display := MeshGen.beveled_block(Vector3(0.18,0.09,0.025),screen,0.012)
        defuse_display.position = Vector3(0.08,0.05,-0.15)
        root.add_child(defuse_display)
        for i in range(4):
            var key := MeshGen.beveled_block(Vector3(0.045,0.035,0.025),metal,0.006)
            key.position = Vector3(-0.02+float(i)*0.06,-0.07,-0.15)
            root.add_child(key)
    elif kind == "shield":
        var shield := MeshGen.beveled_block(Vector3(0.58,0.78,0.12),polymer,0.055)
        root.add_child(shield)
        var plate := MeshGen.beveled_block(Vector3(0.43,0.59,0.04),metal,0.03)
        plate.position.z = -0.08
        root.add_child(plate)
        var emblem := MeshGen.beveled_block(Vector3(0.2,0.12,0.025),screen,0.015)
        emblem.position = Vector3(0,0.1,-0.11)
        root.add_child(emblem)
    else:
        var radio := MeshGen.beveled_block(Vector3(0.25,0.42,0.13),polymer,0.035)
        root.add_child(radio)
        var radio_display := MeshGen.beveled_block(Vector3(0.16,0.1,0.025),screen,0.012)
        radio_display.position = Vector3(0,0.08,-0.08)
        root.add_child(radio_display)
        var antenna := MeshGen._cylinder(root,Vector3(-0.085,0.31,0),0.012,0.34,metal,12)
        antenna.rotation.z = deg_to_rad(-8)
        for i in range(3):
            var knob := MeshGen._cylinder(root,Vector3(0.09,0.19-float(i)*0.08,-0.08),0.022,0.025,metal,12)
            knob.rotation.x = PI*0.5
    root.set_meta("inspection_item_id",str(item.get("id","")))
    return root

func _build_specialization_token(item: Dictionary) -> Node3D:
    var root := Node3D.new()
    var metal := MeshGen.steel_material()
    var accent := MeshGen.material_for("specialization_token_accent",Color(0.16,0.62,0.74),0.72,0.28)
    var coin := MeshGen._cylinder(root,Vector3.ZERO,0.27,0.07,metal,48)
    coin.rotation.x = PI*0.5
    var face := MeshGen._cylinder(root,Vector3(0,0,-0.045),0.22,0.018,accent,48)
    face.rotation.x = PI*0.5
    MeshGen._sphere(root,Vector3(0,0,-0.065),0.095,0.045,metal)
    var ring := MeshGen._cylinder(root,Vector3(0,0,-0.075),0.15,0.012,metal,48)
    ring.rotation.x = PI*0.5
    root.set_meta("specialization_id",str(item.get("id","")))
    return root

func _on_viewport_input(event: InputEvent) -> void:
    if event is InputEventMouseButton:
        if event.button_index == MOUSE_BUTTON_LEFT:
            dragging = event.pressed
            last_pointer = event.position
        elif event.button_index == MOUSE_BUTTON_WHEEL_UP and event.pressed:
            camera_distance = maxf(1.2,camera_distance-0.18)
            camera.position.z = camera_distance
        elif event.button_index == MOUSE_BUTTON_WHEEL_DOWN and event.pressed:
            camera_distance = minf(5.0,camera_distance+0.18)
            camera.position.z = camera_distance
    elif event is InputEventMouseMotion and dragging:
        _rotate_model(event.position)
    elif event is InputEventScreenTouch:
        dragging = event.pressed
        last_pointer = event.position
    elif event is InputEventScreenDrag:
        _rotate_model(event.position)

func _rotate_model(pointer: Vector2) -> void:
    var delta := pointer-last_pointer
    pivot.rotation.y += delta.x*0.009
    pivot.rotation.x = clampf(pivot.rotation.x+delta.y*0.006,-0.8,0.8)
    last_pointer = pointer
