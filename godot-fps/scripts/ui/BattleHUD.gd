extends CanvasLayer
class_name BlackTideHUD
var player: BlackTidePlayer
var manager: BlackTideMatch
var store: BlackTideStore
var ammo_label: Label
var health_label: Label
var score_label: Label
var message: Label
var wallet: Label
func setup(p: BlackTidePlayer,m: BlackTideMatch,s: BlackTideStore) -> void:
    player=p
    manager=m
    store=s
    _build()
    player.weapon.connect("ammo_changed",_ammo)
    manager.score_changed.connect(_score)
    manager.time_changed.connect(func(_s): _score(manager.team_a,manager.team_b))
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
    var row=HBoxContainer.new()
    row.anchor_left=0.01
    row.anchor_right=0.99
    row.anchor_top=0.78
    row.anchor_bottom=0.99
    row.alignment=BoxContainer.ALIGNMENT_CENTER
    row.add_theme_constant_override("separation",4)
    add_child(row)
    _button(row,"◀",func(): player.move_input=Vector2(-1,0))
    _button(row,"▲",func(): player.move_input=Vector2(0,-1))
    _button(row,"СТОП",func(): player.move_input=Vector2.ZERO)
    _button(row,"ОГОНЬ",func(): player.fire())
    _button(row,"ADS",func(): player.toggle_ads())
    _button(row,"RELOAD",func(): player.reload())
    _button(row,"JUMP",func(): player.jump())
    _button(row,"CROUCH",func(): player.toggle_crouch())
    _button(row,"GRENADE",func(): player.throw_grenade())
    _button(row,"RU/EN",func(): _language())
    _button(row,"CASE",func(): _case())
func _button(row: HBoxContainer,label: String,action: Callable) -> void:
    var b=Button.new()
    b.text=label
    b.custom_minimum_size=Vector2(70,60)
    b.pressed.connect(action)
    row.add_child(b)
func _process(_delta: float) -> void:
    health_label.text="HP %d  ARM %d" % [int(player.health),int(player.armor)]
    wallet.text="CREDITS %d  GOLD %d" % [store.credits,store.gold]
func _ammo(a: int,r: int) -> void:
    ammo_label.text="BT-04 %d / %d" % [a,r]
func _score(a: int,b: int) -> void:
    score_label.text="BLUE %d | %s | %d RED" % [a,manager.get_time_label(),b]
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
