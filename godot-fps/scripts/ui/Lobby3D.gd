extends CanvasLayer
class_name BlackTideLobby
signal section_selected(section: String)
const GearCatalog = preload("res://scripts/equipment/GearCatalog.gd")
const OutfitCatalog = preload("res://scripts/equipment/OutfitCatalog.gd")
const ArmorCatalog = preload("res://scripts/equipment/ArmorCatalog.gd")
const MapCatalog = preload("res://scripts/world/MapCatalog.gd")
const WeaponCatalog = preload("res://scripts/weapons/WeaponCatalog.gd")
const OperatorCustomizer = preload("res://scripts/player/CharacterCustomizer.gd")
const MeshGen = preload("res://scripts/world/DetailedMeshGenerator.gd")
const WeaponBuilder = preload("res://scripts/weapons/ProceduralWeaponBuilder.gd")
var masks: Array[Dictionary] = []
var gloves: Array[Dictionary] = []
var weapons: Array[Dictionary] = []
var mask_index := 0
var glove_index := 0
var weapon_index := 0
var vest_index := 0
var outfit_index := 0
var outfits: Array[Dictionary] = []
var vests: Array[Dictionary] = []
var viewport: SubViewport
var operator: Node3D
var customizer: Node3D
var lobby_weapon: Node3D
var dragging := false
var last_pointer := Vector2.ZERO
var yaw := 0.0
var info: Label
var selected_map_id := "shlyuz"
var selected_mode := "demolition"

func _ready() -> void:
    layer = 80
    masks = GearCatalog.masks()
    gloves = GearCatalog.gloves()
    outfits = OutfitCatalog.all()
    vests = ArmorCatalog.all()
    weapons = WeaponCatalog.all()
    _build_scene()
    _build_ui()
    _refresh_loadout()

func _build_scene() -> void:
    var root := Control.new()
    root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    add_child(root)
    var studio := SubViewportContainer.new()
    studio.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    studio.stretch = true
    root.add_child(studio)
    viewport = SubViewport.new()
    viewport.size = Vector2i(1280,720)
    viewport.render_target_update_mode = SubViewport.UPDATE_ALWAYS
    viewport.own_world_3d = true
    studio.add_child(viewport)
    var world := WorldEnvironment.new()
    var env := Environment.new()
    env.background_mode = Environment.BG_COLOR
    env.background_color = Color(0.018,0.035,0.055)
    env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
    env.ambient_light_color = Color(0.42,0.53,0.62)
    env.ambient_light_energy = 0.7
    world.environment = env
    viewport.add_child(world)
    var room := Node3D.new()
    viewport.add_child(room)
    _box(room,Vector3(0,-0.2,0),Vector3(16,0.4,12),Color(0.055,0.075,0.09))
    _box(room,Vector3(0,3,-5.8),Vector3(16,6,0.3),Color(0.08,0.12,0.15))
    _box(room,Vector3(-7.8,3,0),Vector3(0.3,6,12),Color(0.07,0.1,0.13))
    _box(room,Vector3(7.8,3,0),Vector3(0.3,6,12),Color(0.07,0.1,0.13))
    for i in range(5):
        _box(room,Vector3(-5.5+i*2.7,1.3,-4.8),Vector3(1.9,0.12,0.7),Color(0.12,0.17,0.2))
    var light := OmniLight3D.new()
    light.position = Vector3(0,4,0)
    light.light_energy = 4.0
    light.omni_range = 15
    room.add_child(light)
    var camera := Camera3D.new()
    camera.position = Vector3(0,2.1,7.2)
    camera.current = true
    viewport.add_child(camera)
    camera.look_at(Vector3(0,1.1,0))
    customizer = OperatorCustomizer.new()
    customizer.name = "LobbyOperatorCustomizer"
    customizer.position = Vector3(0,0,0)
    room.add_child(customizer)
    operator = customizer
    studio.gui_input.connect(_on_studio_input)

func _box(parent: Node3D, at: Vector3, dimensions: Vector3, color: Color) -> void:
    var mesh_instance := MeshInstance3D.new()
    var mesh := BoxMesh.new()
    mesh.size = dimensions
    mesh_instance.mesh = mesh
    var material := StandardMaterial3D.new()
    material.albedo_color = color
    material.metallic = 0.28
    material.roughness = 0.72
    mesh_instance.material_override = material
    mesh_instance.position = at
    parent.add_child(mesh_instance)

func _build_ui() -> void:
    var shade := ColorRect.new()
    shade.color = Color(0.01,0.02,0.035,0.28)
    shade.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    add_child(shade)
    var header := VBoxContainer.new()
    header.anchor_left = 0.035
    header.anchor_top = 0.035
    header.anchor_right = 0.55
    header.anchor_bottom = 0.48
    add_child(header)
    var title := Label.new()
    title.text = "BLACK TIDE  /  ОПЕРАТИВНАЯ БАЗА"
    title.add_theme_font_size_override("font_size",28)
    header.add_child(title)
    info = Label.new()
    info.text = "ОПЕРАТИВНИК: BT-01   •   МАСКА: M-01   •   БРОНЕЖИЛЕТ: V-01\nПЕРЧАТКИ: G-01   •   ОРУЖИЕ: BT-AR01"
    info.add_theme_font_size_override("font_size",16)
    header.add_child(info)
    var map_label := Label.new()
    map_label.text = "ВЫБОР ЛОКАЦИИ / 21 КАРТА"
    header.add_child(map_label)
    var map_picker := OptionButton.new()
    map_picker.custom_minimum_size = Vector2(360,46)
    var map_index := 0
    for map_info in MapCatalog.all_maps():
        map_picker.add_item(str(map_info.name))
        map_picker.set_item_metadata(map_index,str(map_info.id))
        if str(map_info.id) == selected_map_id:
            map_picker.select(map_index)
        map_index += 1
    map_picker.item_selected.connect(func(index: int):
        selected_map_id = str(map_picker.get_item_metadata(index))
    )
    header.add_child(map_picker)
    var mode_label := Label.new()
    mode_label.text = "РЕЖИМ БОЯ"
    header.add_child(mode_label)
    var mode_picker := OptionButton.new()
    mode_picker.custom_minimum_size = Vector2(360, 42)
    var modes := [
        ["team_deathmatch", "КОМАНДНЫЙ БОЙ  •  10 мин  •  5v5  •  50 устранений"],
        ["demolition", "ЗАКЛАДКА  •  90 сек/раунд  •  5v5  •  5 раундов"],
        ["free_for_all", "КАЖДЫЙ ЗА СЕБЯ  •  8 мин  •  10 FFA  •  30 устранений"],
        ["capture", "ЗАХВАТ  •  12 мин  •  5v5  •  удержание точек"],
        ["arms_race", "ГОНКА ВООРУЖЕНИЙ  •  10 мин  •  5v5  •  цепочка оружия"],
        ["sniper_duel", "СНАЙПЕРСКАЯ ДУЭЛЬ  •  6 мин  •  5v5  •  точность"],
        ["hardcore", "ХАРДКОР  •  8 мин  •  5v5  •  повышенный урон"],
        ["training", "ТРЕНИРОВКА  •  без таймера  •  боты и полигон"]
    ]
    for mode in modes:
        mode_picker.add_item(str(mode[1]))
        mode_picker.set_item_metadata(mode_picker.item_count - 1, str(mode[0]))
    mode_picker.select(1)
    mode_picker.item_selected.connect(func(index: int):
        selected_mode = str(mode_picker.get_item_metadata(index))
    )
    header.add_child(mode_picker)
    var mode_hint := Label.new()
    mode_hint.text = "НАГРАДЫ: XP + кредиты за результат матча"
    header.add_child(mode_hint)
    var menu := VBoxContainer.new()
    menu.anchor_left = 0.73
    menu.anchor_top = 0.16
    menu.anchor_right = 0.965
    menu.anchor_bottom = 0.88
    menu.add_theme_constant_override("separation",10)
    add_child(menu)
    _menu_button(menu,"В БОЙ","battle")
    _menu_button(menu,"АРСЕНАЛ","arsenal")
    _menu_button(menu,"ЭКИПИРОВКА","equipment")
    _menu_button(menu,"УЛУЧШЕНИЯ 7 УР.","upgrades")
    _menu_button(menu,"МАСТЕРСТВО","mastery")
    _menu_button(menu,"ПУТЬ К СЛАВЕ","glory")
    _menu_button(menu,"МАГАЗИН И КЕЙСЫ","store")
    _menu_button(menu,"НАСТРОЙКИ","settings")
    _menu_button(menu,"БОЕВЫЕ СЕРИИ","series")
    var gear_row := HBoxContainer.new()
    gear_row.anchor_left = 0.035
    gear_row.anchor_top = 0.72
    gear_row.anchor_right = 0.68
    gear_row.anchor_bottom = 0.88
    gear_row.add_theme_constant_override("separation",8)
    add_child(gear_row)
    _cycle_button(gear_row,"МАСКА", "mask")
    _cycle_button(gear_row,"БРОНЯ", "vest")
    _cycle_button(gear_row,"ПЕРЧАТКИ", "glove")
    _cycle_button(gear_row,"ОРУЖИЕ", "weapon")
    _cycle_button(gear_row,"КОСТЮМ", "outfit")
    var quick_links := HBoxContainer.new()
    quick_links.anchor_left = 0.035
    quick_links.anchor_top = 0.57
    quick_links.anchor_right = 0.68
    quick_links.anchor_bottom = 0.66
    quick_links.add_theme_constant_override("separation", 6)
    add_child(quick_links)
    _quick_button(quick_links, "ПРОФИЛЬ", "profile")
    _quick_button(quick_links, "РЕЙТИНГ", "rating")
    _quick_button(quick_links, "КОНТРАКТЫ", "contracts")
    _quick_button(quick_links, "СОБЫТИЯ", "events")
    _quick_button(quick_links, "ДРУЗЬЯ / КЛАН", "friends")
    _quick_button(quick_links, "БОЕВОЙ ПРОПУСК", "battlepass")
    var footer := Label.new()
    footer.anchor_left = 0.035
    footer.anchor_top = 0.92
    footer.anchor_right = 0.68
    footer.anchor_bottom = 0.98
    footer.text = "СВАЙП ПО ОПЕРАТИВНИКУ — ВРАЩЕНИЕ МОДЕЛИ"
    add_child(footer)

func _menu_button(parent: VBoxContainer, caption: String, section: String) -> void:
    var button := Button.new()
    button.text = caption
    button.custom_minimum_size = Vector2(0,54)
    button.pressed.connect(func(): section_selected.emit(section))
    var skin := StyleBoxFlat.new()
    skin.bg_color = Color(0.035,0.085,0.12,0.9)
    skin.border_color = Color(0.18,0.58,0.72,0.95)
    skin.set_border_width_all(1)
    skin.set_corner_radius_all(12)
    button.add_theme_stylebox_override("normal",skin)
    parent.add_child(button)

func _quick_button(parent: HBoxContainer, caption: String, section: String) -> void:
    var button := Button.new()
    button.text = caption
    button.custom_minimum_size = Vector2(0, 42)
    button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    button.add_theme_font_size_override("font_size", 12)
    button.pressed.connect(func(): section_selected.emit(section))
    var skin := StyleBoxFlat.new()
    skin.bg_color = Color(0.035, 0.085, 0.12, 0.92)
    skin.border_color = Color(0.18, 0.58, 0.72, 0.95)
    skin.set_border_width_all(1)
    skin.set_corner_radius_all(9)
    button.add_theme_stylebox_override("normal", skin)
    parent.add_child(button)

func _on_studio_input(event: InputEvent) -> void:
    if event is InputEventScreenTouch:
        dragging = event.pressed
        last_pointer = event.position
    elif event is InputEventScreenDrag and dragging:
        yaw += (event.position.x-last_pointer.x)*0.012
        operator.rotation.y = yaw
        last_pointer = event.position
    elif event is InputEventMouseButton:
        dragging = event.pressed and event.button_index == MOUSE_BUTTON_LEFT
        last_pointer = event.position
    elif event is InputEventMouseMotion and dragging:
        yaw += event.relative.x*0.012
        operator.rotation.y = yaw

func _cycle_button(parent: HBoxContainer, caption: String, kind: String) -> void:
    var button := Button.new()
    button.text = caption + "  ‹ / ›"
    button.custom_minimum_size = Vector2(130,48)
    button.pressed.connect(func(): _cycle_loadout(kind))
    parent.add_child(button)

func _cycle_loadout(kind: String) -> void:
    match kind:
        "mask":
            mask_index = (mask_index + 1) % maxi(1,masks.size())
        "glove":
            glove_index = (glove_index + 1) % maxi(1,gloves.size())
        "weapon":
            weapon_index = (weapon_index + 1) % maxi(1,weapons.size())
        "vest":
            vest_index = (vest_index + 1) % maxi(1,vests.size())
        "outfit":
            outfit_index = (outfit_index + 1) % maxi(1,outfits.size())
    _refresh_loadout()

func _refresh_loadout() -> void:
    if masks.is_empty() or gloves.is_empty() or weapons.is_empty():
        return
    var mask: Dictionary = masks[mask_index]
    var glove: Dictionary = gloves[glove_index]
    var weapon: Dictionary = weapons[weapon_index]
    var outfit_name := str(outfits[outfit_index].get("name","Костюм")) if not outfits.is_empty() else "Костюм"
    var vest_name := str(vests[vest_index].get("name","Бронежилет")) if not vests.is_empty() else "Бронежилет"
    info.text = "ОПЕРАТИВНИК BT-01  •  %s  •  %s\nПЕРЧАТКИ: %s  •  ОРУЖИЕ: %s  •  ОБРАЗ: %s" % [str(mask.get("name","Маска")),vest_name,str(glove.get("name","Перчатки")),str(weapon.get("name",weapon.get("id","BT-AR01"))),outfit_name]
    if is_instance_valid(customizer) and customizer.has_method("apply_catalog_loadout"):
        customizer.call("apply_catalog_loadout",mask_index,vest_index,glove_index)
    if is_instance_valid(customizer) and customizer.has_method("apply_costume") and not outfits.is_empty():
        customizer.call("apply_costume",str(outfits[outfit_index].get("id","holiday_knit")))
    if is_instance_valid(lobby_weapon):
        lobby_weapon.queue_free()
    if is_instance_valid(customizer):
        lobby_weapon = WeaponBuilder.build(weapon,weapon_index%6)
        lobby_weapon.name = "SelectedLobbyWeapon"
        lobby_weapon.position = Vector3(0.48,1.1,-0.28)
        lobby_weapon.rotation = Vector3(deg_to_rad(-8),deg_to_rad(90),deg_to_rad(5))
        lobby_weapon.scale = Vector3.ONE*0.72
        customizer.add_child(lobby_weapon)
    var state := get_node_or_null("/root/BlackTideGameState")
    if state:
        state.unlock_item("masks",str(mask.get("id","")))
        state.unlock_item("gloves",str(glove.get("id","")))
        state.unlock_item("weapons",str(weapon.get("id","")))
