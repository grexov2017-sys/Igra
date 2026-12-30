extends CanvasLayer
class_name BlackTideHUD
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
    gps=BlackTideGPS.new()
    gps.name="TacticalGPS"
    add_child(gps)
    gps.set_full_screen(false)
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
    b.button_down.connect(down)
    b.button_up.connect(up)
    row.add_child(b)
func _button(row: HBoxContainer,label: String,action: Callable) -> void:
    var b=Button.new()
    b.text=label
    b.custom_minimum_size=Vector2(76,58)
    b.pressed.connect(action)
    row.add_child(b)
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
    if store.credits>=500:
        store.credits-=500
        store.gold+=5
        store.save_local()
        message.text="CASE DEMO: +5 GOLD"
    else: message.text="NOT ENOUGH CREDITS"
