extends Node3D
const Level=preload("res://scripts/world/LevelBuilder.gd")
const Player=preload("res://scripts/player/PlayerController.gd")
const HUD=preload("res://scripts/ui/BattleHUD.gd")
const Audio=preload("res://scripts/audio/AudioManager.gd")
const Radio=preload("res://scripts/audio/RadioVoiceManager.gd")
const Match=preload("res://scripts/core/GameManager.gd")
const Store=preload("res://scripts/store/StoreSystem.gd")
const Vehicles=preload("res://scripts/vehicles/VehicleManager.gd")
const Bot=preload("res://scripts/ai/BotAI.gd")
const OSM=preload("res://scripts/world/ShlyuzOSMBuilder.gd")
const AssetLoader=preload("res://scripts/world/AssetLoader.gd")
const Customizer=preload("res://scripts/player/CharacterCustomizer.gd")
func _ready() -> void:
    name="BlackTide"
    _environment()
    for pair in [[Audio,"AudioManager"],[Radio,"RadioVoiceManager"],[Match,"GameManager"],[Store,"StoreSystem"],[AssetLoader,"AssetLoader"]]:
        var node=pair[0].new()
        node.name=pair[1]
        add_child(node)
    var level=Level.new()
    level.name="ShlyuzBlockout"
    add_child(level)
    level.build("shlyuz")
    var osm=OSM.new()
    osm.name="ShlyuzOSM"
    add_child(osm)
    osm.build_snapshot()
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
    var operator_model=Customizer.new()
    operator_model.name="OperatorCustomizer"
    player.add_child(operator_model)
    player.position=Vector3(0,2,8)
    add_child(player)
    var vehicles=Vehicles.new()
    vehicles.name="VehicleManager"
    add_child(vehicles)
    vehicles.setup(player)
    var hud=HUD.new()
    hud.name="BattleHUD"
    add_child(hud)
    hud.setup(player,get_node("GameManager"),get_node("StoreSystem"),vehicles)
    for i in range(4):
        var bot=Bot.new()
        bot.name="Bot_%02d"%i
        bot.position=Vector3(-28+i*18,1,-22-(i%2)*12)
        add_child(bot)
    get_node("AudioManager").play_music("lobby")
    get_node("RadioVoiceManager").set_language("ru")
    get_node("GameManager").start_match("demolition","shlyuz")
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
    world.environment=env
    add_child(world)
    var sun=DirectionalLight3D.new()
    sun.rotation_degrees=Vector3(-48,-32,0)
    sun.light_energy=1.25
    sun.shadow_enabled=true
    add_child(sun)
