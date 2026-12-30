extends Node3D
const Level=preload("res://scripts/world/LevelBuilder.gd")
const Player=preload("res://scripts/player/PlayerController.gd")
const HUD=preload("res://scripts/ui/BattleHUD.gd")
const Audio=preload("res://scripts/audio/AudioManager.gd")
const Radio=preload("res://scripts/audio/RadioVoiceManager.gd")
const Match=preload("res://scripts/core/GameManager.gd")
const Store=preload("res://scripts/store/StoreSystem.gd")
func _ready() -> void:
    _environment()
    for pair in [[Audio,"AudioManager"],[Radio,"RadioVoiceManager"],[Match,"GameManager"],[Store,"StoreSystem"]]:
        var node=pair[0].new()
        node.name=pair[1]
        add_child(node)
    var level=Level.new()
    level.name="ShlyuzBlockout"
    add_child(level)
    level.build("shlyuz")
    var player=CharacterBody3D.new()
    player.name="Player"
    player.set_script(Player)
    var capsule=CapsuleShape3D.new()
    capsule.radius=0.42
    capsule.height=1.8
    var collision=CollisionShape3D.new()
    collision.shape=capsule
    collision.position.y=0.9
    player.add_child(collision)
    player.position=Vector3(0,2,8)
    add_child(player)
    var hud=HUD.new()
    hud.name="BattleHUD"
    add_child(hud)
    hud.setup(player,get_node("GameManager"),get_node("StoreSystem"))
    get_node("AudioManager").play_music("lobby")
    get_node("RadioVoiceManager").set_language("ru")
    get_node("GameManager").start_match("team_deathmatch","shlyuz")
func _environment() -> void:
    var world=WorldEnvironment.new()
    var env=Environment.new()
    env.background_mode=Environment.BG_SKY
    var sky=Sky.new()
    var material=ProceduralSkyMaterial.new()
    material.sky_top_color=Color(0.10,0.23,0.34)
    material.sky_horizon_color=Color(0.55,0.64,0.66)
    sky.sky_material=material
    env.sky=sky
    env.tonemap_mode=Environment.TONE_MAPPER_FILMIC
    env.glow_enabled=true
    env.glow_intensity=0.35
    env.ssao_enabled=true
    env.volumetric_fog_enabled=false
    world.environment=env
    add_child(world)
    var sun=DirectionalLight3D.new()
    sun.rotation_degrees=Vector3(-48,-32,0)
    sun.light_energy=1.25
    sun.shadow_enabled=true
    add_child(sun)
