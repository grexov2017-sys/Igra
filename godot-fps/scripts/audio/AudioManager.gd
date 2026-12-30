extends Node
class_name BlackTideAudio
var music: AudioStreamPlayer
var combat: AudioStreamPlayer
func _ready() -> void:
    for bus in [["Music",-5.0],["SFX",0.0],["Voice",-1.0],["UI",-3.0]]:
        var idx=AudioServer.get_bus_index(bus[0])
        if idx<0:
            AudioServer.add_bus()
            idx=AudioServer.bus_count-1
            AudioServer.set_bus_name(idx,bus[0])
        AudioServer.set_bus_volume_db(idx,bus[1])
    music=AudioStreamPlayer.new()
    music.bus="Music"
    add_child(music)
    combat=AudioStreamPlayer.new()
    combat.bus="Music"
    add_child(combat)
    music.stream=_synth(0)
    music.play()
func _synth(intensity: float) -> AudioStreamWAV:
    var rate=22050
    var count=rate*8
    var bytes=PackedByteArray()
    bytes.resize(count*2)
    for i in range(count):
        var t=float(i)/rate
        var v=sin(TAU*55*t)*0.16+sin(TAU*110*t)*0.07+sin(TAU*2*t)*0.08*intensity
        var n=int(clampf(v*32767,-32767,32767))
        bytes[i*2]=n&255
        bytes[i*2+1]=(n>>8)&255
    var wav=AudioStreamWAV.new()
    wav.data=bytes
    wav.format=AudioStreamWAV.FORMAT_16_BITS
    wav.mix_rate=rate
    wav.stereo=false
    wav.loop_mode=AudioStreamWAV.LOOP_FORWARD
    return wav
func _tone(freq: float,duration: float) -> AudioStreamWAV:
    var rate=22050
    var count=maxi(1,int(rate*duration))
    var bytes=PackedByteArray()
    bytes.resize(count*2)
    for i in range(count):
        var n=int(sin(TAU*freq*float(i)/rate)*0.12*32767)
        bytes[i*2]=n&255
        bytes[i*2+1]=(n>>8)&255
    var wav=AudioStreamWAV.new()
    wav.data=bytes
    wav.format=AudioStreamWAV.FORMAT_16_BITS
    wav.mix_rate=rate
    wav.stereo=false
    return wav
func play_music(_kind: String) -> void:
    music.stream=_synth(0)
    music.play()
func set_combat_intensity(amount: float) -> void:
    combat.stream=_synth(clampf(amount,0,1))
    combat.volume_db=-7
    combat.play()
func _spatial(pos: Vector3,freq: float,duration: float,volume: float) -> void:
    var p=AudioStreamPlayer3D.new()
    p.stream=_tone(freq,duration)
    p.bus="SFX"
    p.max_distance=55
    p.volume_db=volume
    get_tree().current_scene.add_child(p)
    p.global_position=pos
    p.finished.connect(p.queue_free)
    p.play()
func play_footstep(pos: Vector3,surface: String) -> void:
    var f={"asphalt":95,"concrete":115,"metal":210,"wood":145,"snow":72,"grass":82,"water":60}
    _spatial(pos,f.get(surface,115),0.08,-14)
func play_weapon_shot(pos: Vector3,suppressed: bool) -> void:
    _spatial(pos,82 if not suppressed else 145,0.2,-2)
    _spatial(pos,420,0.035,-12)
func play_reload_stage(stage: int) -> void:
    play_ui_tone([185,280,360][clampi(stage,0,2)],0.09)
func play_ui_tone(freq: float,duration: float) -> void:
    var p=AudioStreamPlayer.new()
    p.stream=_tone(freq,duration)
    p.bus="UI"
    add_child(p)
    p.finished.connect(p.queue_free)
    p.play()

func play_voice(path: String) -> void:
    if not FileAccess.file_exists(path):
        return
    var stream := load(path) as AudioStream
    if stream == null:
        push_warning("Radio voice asset could not be loaded: " + path)
        return
    var player := AudioStreamPlayer.new()
    player.stream = stream
    player.bus = "Voice"
    player.volume_db = -2.0
    add_child(player)
    player.finished.connect(player.queue_free)
    player.play()
