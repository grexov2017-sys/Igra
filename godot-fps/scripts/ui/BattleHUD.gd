extends CanvasLayer
class_name BlackTideHUD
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
var score_label: Label
var message: Label
var wallet: Label
var speed_label: Label
var gps: BlackTideGPS
var gas=0.0
var steer=0.0
var braking=false
var horn=false
var inspector: Control
var weapon_picker: OptionButton
var settings_menu: CanvasLayer
var mastery_menu: CanvasLayer
var glory_menu: CanvasLayer
func setup(p: BlackTidePlayer,m: BlackTideMatch,s: BlackTideStore,v: BlackTideVehicleManager) -> void:
    player=p
    manager=m
    store=s
    vehicles=v
    _build()
    player.weapon.connect("ammo_changed",_ammo)
    manager.score_changed.connect(_score)
    manager.time_changed.connect(func(_seconds): _score(manager.rounds_a if manager.mode=="demolition" else manager.team_a,manager.rounds_b if manager.mode=="demolition" else manager.team_b))
    manager.bomb_state_changed.connect(func(state,seconds): message.text="BOMB "+state.to_upper()+" "+str(seconds))
    manager.match_finished.connect(_on_match_finished)
    var streak_system := get_node_or_null("/root/BlackTide/KillstreakSystem")
    if streak_system:
        streak_system.tactical_scan.connect(func(positions: Array[Vector3]): gps.set_enemy_positions(positions))
        streak_system.streak_activated.connect(func(_kind: String, text: String): message.text = text)
    var radio=get_node_or_null("/root/BlackTide/RadioVoiceManager")
    if radio: radio.callout.connect(func(t): message.text=t)
func _build() -> void:
    score_label=Label.new()
    score_label.anchor_left=0.3
    score_label.anchor_right=0.7
    score_label.anchor_bottom=0.08
    score_label.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
    add_child(score_label)
    ammo_label=Label.new()
    ammo_label.anchor_left=0.82
    ammo_label.anchor_right=0.98
    ammo_label.anchor_top=0.1
    ammo_label.anchor_bottom=0.18
    ammo_label.horizontal_alignment=HORIZONTAL_ALIGNMENT_RIGHT
    add_child(ammo_label)
    health_label=Label.new()
    health_label.anchor_left=0.38
    health_label.anchor_right=0.62
    health_label.anchor_top=0.91
    health_label.anchor_bottom=0.98
    health_label.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
    add_child(health_label)
    wallet=Label.new()
    wallet.anchor_left=0.02
    wallet.anchor_right=0.25
    wallet.anchor_top=0.02
    wallet.anchor_bottom=0.08
    add_child(wallet)
    message=Label.new()
    message.anchor_left=0.25
    message.anchor_right=0.75
    message.anchor_top=0.12
    message.anchor_bottom=0.19
    message.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
    add_child(message)
    speed_label=Label.new()
    speed_label.anchor_left=0.76
    speed_label.anchor_right=0.98
    speed_label.anchor_top=0.2
    speed_label.anchor_bottom=0.25
    speed_label.horizontal_alignment=HORIZONTAL_ALIGNMENT_RIGHT
    add_child(speed_label)
    var row=HBoxContainer.new()
    row.anchor_left=0.01
    row.anchor_right=0.99
    row.anchor_top=0.78
    row.anchor_bottom=0.99
    row.alignment=BoxContainer.ALIGNMENT_CENTER
    add_child(row)
    _button(row,"◀",func(): player.move_input=Vector2(-1,0))
    _button(row,"▲",func(): player.move_input=Vector2(0,-1))
    _button(row,"СТОП",func(): player.move_input=Vector2.ZERO)
    _button(row,"ОГОНЬ",func(): player.fire())
    _button(row,"ADS",func(): player.toggle_ads())
    _button(row,"RELOAD",func(): player.reload())
    _button(row,"SNIPER",func(): player.weapon.call("toggle_weapon"))
    _button(row,"JUMP",func(): player.jump())
    _button(row,"CROUCH",func(): player.toggle_crouch())
    _button(row,"BOMB A/B",func(): _select_site())
    _button(row,"PLANT / DEFUSE",func(): message.text=manager.interact_bomb())
    _button(row,"СЕСТЬ / ВЫЙТИ",func(): _vehicle())
    _button(row,"GPS",func(): gps.set_full_screen(not gps.full_screen))
    _button(row,"RU/EN",func(): _language())
    _button(row,"CASE",func(): _case())
    _button(row,"GRENADE",func(): _throw_grenade())
    _button(row,"C4",func(): _detonate_c4())
    _button(row,"ОБЫСК",func(): _search_raid_loot())
    _button(row,"ЭВАКУАЦИЯ",func(): _begin_raid_extraction())
    _button(row,"БОЕВОЙ ПРОПУСК",func(): _open_battle_pass())
    _button(row,"ОСМОТР",func(): _inspect_weapon())
    _button(row,"СЕРИИ",func(): _open_killstreaks())
    _button(row,"ARSENAL",func(): _open_arsenal())
    _button(row,"МАСТЕРСТВО",func(): _open_mastery())
    _button(row,"ПУТЬ К СЛАВЕ",func(): _open_glory())
    _button(row,"⚙",func(): _open_settings())
    gps=BlackTideGPS.new()
    gps.name="TacticalGPS"
    add_child(gps)
    gps.set_full_screen(false)
    settings_menu=SettingsScript.new()
    settings_menu.name="SettingsMenu"
    add_child(settings_menu)
    inspector=InspectorScript.new()
    inspector.name="WeaponInspector3D"
    inspector.visible=false
    add_child(inspector)
    weapon_picker=OptionButton.new()
    weapon_picker.anchor_left=0.28
    weapon_picker.anchor_right=0.72
    weapon_picker.anchor_top=0.02
    weapon_picker.anchor_bottom=0.09
    weapon_picker.visible=false
    add_child(weapon_picker)
    var catalog=WeaponCatalogScript.all()
    for item in catalog:
        weapon_picker.add_item(str(item.name))
        weapon_picker.set_item_metadata(weapon_picker.item_count-1,str(item.id))
    weapon_picker.item_selected.connect(func(index): inspector.show_weapon(str(weapon_picker.get_item_metadata(index))))
    gps.destination_selected.connect(func(_point): message.text="GPS: маршрут к выбранной точке")
    var controls=HBoxContainer.new()
    controls.anchor_left=0.42
    controls.anchor_right=0.99
    controls.anchor_top=0.65
    controls.anchor_bottom=0.77
    add_child(controls)
    _hold_button(controls,"ГАЗ",func(): gas=1.0,func(): gas=0.0)
    _hold_button(controls,"ТОРМОЗ",func(): braking=true,func(): braking=false)
    _hold_button(controls,"РУЛЬ ◀",func(): steer=-1.0,func(): steer=0.0)
    _hold_button(controls,"РУЛЬ ▶",func(): steer=1.0,func(): steer=0.0)
    _button(controls,"СИГНАЛ",func(): horn=true)
func _process(_delta: float) -> void:
    health_label.text="HP %d  ARM %d"%[int(player.health),int(player.armor)]
    wallet.text="CREDITS %d  GOLD %d"%[store.credits,store.gold]
    speed_label.visible=vehicles.is_driving()
    speed_label.text="KM/H %03d"%int(vehicles.get_vehicle_speed())
    vehicles.set_controls(gas,steer,braking,horn)
    horn=false
func _hold_button(row: HBoxContainer,label: String,down: Callable,up: Callable) -> void:
    var b=Button.new()
    b.text=label
    b.custom_minimum_size=Vector2(76,58)
    b.icon=IconAtlas.icon_texture(label,Color(0.25,0.68,0.82))
    b.expand_icon=true
    _style_button(b)
    b.button_down.connect(down)
    b.button_up.connect(up)
    row.add_child(b)
func _button(row: HBoxContainer,label: String,action: Callable) -> void:
    var b=Button.new()
    b.text=label
    b.custom_minimum_size=Vector2(76,58)
    _style_button(b)
    b.pressed.connect(action)
    row.add_child(b)
func _throw_grenade() -> void:
    var arsenal=get_node_or_null("/root/BlackTide/GrenadeArsenal")
    if arsenal:
        arsenal.throw_item("M67-T",player.camera.global_position, -player.camera.global_transform.basis.z, 13.0)
        message.text="GRENADE OUT"
func _detonate_c4() -> void:
    var arsenal=get_node_or_null("/root/BlackTide/GrenadeArsenal")
    if arsenal:
        arsenal.detonate_c4()
        message.text="C4 DETONATED"
func _open_settings() -> void:
    settings_menu.open_for(player)
func _open_mastery() -> void:
    if mastery_menu == null:
        mastery_menu = MasteryMenuScript.new()
        add_child(mastery_menu)
    mastery_menu.open_menu()
func _open_glory() -> void:
    if glory_menu == null:
        glory_menu = GloryMenuScript.new()
        add_child(glory_menu)
    glory_menu.open_menu()
func _on_match_finished(winner: String, _a: int, _b: int) -> void:
    var won := winner == "blue"
    var progression := get_node_or_null("/root/BlackTide/ProgressionSystem")
    if progression:
        progression.record_event("wins" if won else "losses")
        progression.add_match_xp(100 if won else 35)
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
        var match_credits: int = Economy.credits_for_match(kill_count,0,0,won,credit_mult)
        state.add_match_rewards(match_credits,100 if won else 35,1.0,xp_mult)
        if won: state.contracts["wins"] = int(state.contracts.get("wins",0))+1
        state.save_profile()
    var mastery := get_node_or_null("/root/BlackTide/MasterySystem")
    if mastery and won: mastery.add_points(1)

func _open_arsenal() -> void:
    var opening = not inspector.visible
    inspector.visible = opening
    weapon_picker.visible = opening
    if opening:
        inspector.show_weapon(str(weapon_picker.get_item_metadata(weapon_picker.selected)))
func _style_button(button: Button) -> void:
    var normal := StyleBoxFlat.new()
    normal.bg_color = Color(0.063,0.094,0.149,0.78)
    normal.border_color = Color(0.20,0.48,0.62,0.82)
    normal.set_border_width_all(1)
    normal.set_corner_radius_all(16)
    normal.content_margin_left = 12
    normal.content_margin_right = 12
    normal.content_margin_top = 8
    normal.content_margin_bottom = 8
    var hover := normal.duplicate() as StyleBoxFlat
    hover.bg_color = Color(0.11,0.18,0.25,0.94)
    hover.border_color = Color(0.95,0.58,0.20,1.0)
    var pressed := hover.duplicate() as StyleBoxFlat
    pressed.bg_color = Color(0.16,0.22,0.28,1.0)
    button.add_theme_stylebox_override("normal",normal)
    button.add_theme_stylebox_override("hover",hover)
    button.add_theme_stylebox_override("pressed",pressed)
    button.add_theme_color_override("font_color",Color(0.88,0.94,1.0))
    button.add_theme_color_override("font_hover_color",Color(1.0,0.78,0.42))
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
    var streaks := get_node_or_null("/root/BlackTide/KillstreakSystem")
    if streaks == null:
        return
    var dialog := AcceptDialog.new()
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
            status.text = "Выберите разные киллстрики в трёх слотах.")
    panel.add_child(save)
    for slot in range(3):
        var activate := Button.new()
        activate.text = "АКТИВИРОВАТЬ СЛОТ %d" % (slot+1)
        activate.disabled = not streaks.get_available().has(str(streaks.selected_streaks[slot]))
        activate.pressed.connect(func():
            if streaks.activate_selected(slot,player):
                message.text = "АКТИВИРОВАНО: " + str(streaks.selected_streaks[slot])
                dialog.hide())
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
