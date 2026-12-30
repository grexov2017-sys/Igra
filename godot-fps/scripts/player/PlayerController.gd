extends CharacterBody3D
class_name BlackTidePlayer
const Weapon=preload("res://scripts/weapons/WeaponSystem.gd")
const CombatMath = preload("res://scripts/core/CombatMath.gd")
var look_delta=Vector2.ZERO
var move_input=Vector2.ZERO
var health=100.0
var armor=100.0
var crouched=false
var ads=false
var head: Node3D
var camera: Camera3D
var weapon: Node3D
var step_clock=0.0
var max_health := 100.0
var max_armor := 100.0
var out_of_combat := 0.0
func _ready() -> void:
    head=Node3D.new()
    head.name="Head"
    head.position.y=1.58
    add_child(head)
    camera=Camera3D.new()
    camera.name="Camera3D"
    camera.current=true
    camera.fov=78
    head.add_child(camera)
    weapon=Weapon.new()
    weapon.name="WeaponSystem"
    camera.add_child(weapon)
    weapon.position=Vector3(0.32,-0.28,-0.58)
    if not DisplayServer.is_touchscreen_available(): Input.mouse_mode=Input.MOUSE_MODE_CAPTURED
func _unhandled_input(event: InputEvent) -> void:
    if event is InputEventMouseMotion and Input.mouse_mode==Input.MOUSE_MODE_CAPTURED: look_delta+=event.relative
    elif event is InputEventScreenDrag: look_delta+=event.relative*0.65
    elif event is InputEventMouseButton and event.pressed and event.button_index==MOUSE_BUTTON_LEFT: fire()
    elif event is InputEventKey and event.pressed:
        if event.keycode==KEY_ESCAPE: Input.mouse_mode=Input.MOUSE_MODE_VISIBLE
        elif event.keycode==KEY_R: reload()
        elif event.keycode==KEY_CTRL: toggle_crouch()
func _process(delta: float) -> void:
    out_of_combat += delta
    var mastery = get_node_or_null("/root/BlackTide/MasterySystem")
    if mastery and out_of_combat >= 5.0:
        health = minf(max_health, health + float(mastery.get_modifier("regeneration")) * delta)

func _physics_process(delta: float) -> void:
    var axis=move_input if move_input.length()>0.05 else Input.get_vector("move_left","move_right","move_forward","move_back")
    var settings := ConfigFile.new()
    settings.load("user://settings.cfg")
    var sensitivity := float(settings.get_value("control","sensitivity",50))/50.0
    rotate_y(-look_delta.x*0.0022*sensitivity)
    head.rotation.x=clampf(head.rotation.x-look_delta.y*0.0022*sensitivity,deg_to_rad(-82),deg_to_rad(82))
    look_delta=Vector2.ZERO
    var speed=3.0 if crouched else 5.2
    var mastery = get_node_or_null("/root/BlackTide/MasterySystem")
    if mastery: speed *= 1.0 + float(mastery.get_modifier("run_speed"))
    var direction=(transform.basis*Vector3(axis.x,0,axis.y)).normalized()
    velocity.x=move_toward(velocity.x,direction.x*speed,22*delta)
    velocity.z=move_toward(velocity.z,direction.z*speed,22*delta)
    if not is_on_floor(): velocity.y-=18*delta
    elif Input.is_action_just_pressed("jump"): velocity.y=6
    move_and_slide()
    _footsteps(delta,direction.length())
func _footsteps(delta: float,moving: float) -> void:
    if not is_on_floor() or moving<0.1: step_clock=0; return
    step_clock+=delta
    if step_clock>0.48:
        step_clock=0
        var hit=get_world_3d().direct_space_state.intersect_ray(PhysicsRayQueryParameters3D.create(global_position+Vector3.UP*0.2,global_position+Vector3.DOWN))
        var surface="concrete"
        if hit and hit.collider.has_meta("surface"): surface=str(hit.collider.get_meta("surface"))
        var audio=get_node_or_null("/root/BlackTide/AudioManager")
        if audio: audio.play_footstep(global_position,surface)
func fire() -> void:
    weapon.call("fire")
func reload() -> void:
    weapon.call("reload")
func jump() -> void:
    if is_on_floor(): velocity.y=6
func toggle_ads() -> void:
    ads=not ads
    create_tween().tween_property(camera,"fov",48 if ads else 78,0.16)
func toggle_crouch() -> void:
    crouched=not crouched
    head.position.y=1.12 if crouched else 1.58
func throw_grenade() -> void:
    var audio=get_node_or_null("/root/BlackTide/AudioManager")
    if audio: audio.play_ui_tone(180,0.12)
func apply_damage(amount: float) -> void:
    out_of_combat = 0.0
    var mastery = get_node_or_null("/root/BlackTide/MasterySystem")
    var incoming := amount
    if mastery: incoming *= 1.0 - clampf(float(mastery.get_modifier("damage_resist")),0.0,0.5)
    var split: Dictionary = CombatMath.split_armor_damage(incoming,armor)
    armor = float(split["armor_remaining"])
    health = maxf(0.0,health-float(split["health_damage"]))
    if mastery:
        max_health = 100.0 + float(mastery.get_modifier("max_hp"))
        max_armor = 100.0 + float(mastery.get_modifier("max_armor"))
