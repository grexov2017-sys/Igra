extends Node
class_name BlackTideMatch
signal score_changed(a: int,b: int)
signal time_changed(seconds: int)
const MODES=["team_deathmatch","demolition","free_for_all","capture","arms_race","sniper_duel","hardcore","training"]
const MAPS=["shlyuz","harbor","desert","snow","rooftops","factory","night_dock","range","bunker"]
var mode="team_deathmatch"
var map="shlyuz"
var seconds=300
var team_a=0
var team_b=0
var clock: Timer
func _ready() -> void:
    clock=Timer.new()
    clock.wait_time=1
    clock.timeout.connect(_tick)
    add_child(clock)
func start_match(mode_id: String,map_id: String) -> void:
    mode=mode_id if MODES.has(mode_id) else "training"
    map=map_id if MAPS.has(map_id) else "shlyuz"
    seconds=0 if mode=="training" else 300
    team_a=0
    team_b=0
    score_changed.emit(0,0)
    if seconds>0: clock.start()
    var radio=get_node_or_null("/root/BlackTide/RadioVoiceManager")
    if radio: radio.announce("match_start")
func _tick() -> void:
    seconds=maxi(0,seconds-1)
    time_changed.emit(seconds)
    if seconds==30:
        var audio=get_node_or_null("/root/BlackTide/AudioManager")
        if audio: audio.set_combat_intensity(1)
    if seconds==0: clock.stop()
func get_time_label() -> String:
    return "%02d:%02d" % [seconds/60,seconds%60]
