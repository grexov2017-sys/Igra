extends Node
class_name BlackTideKillcamRecorder
@export_range(1.0,10.0,0.5) var duration := 4.0
var samples: Array[Dictionary] = []
var recording := true
var playback := false
var playback_time := 0.0
signal playback_finished
func record_frame(actor: Node3D, event: String = "") -> void:
    if not recording or actor == null: return
    samples.append({"t":Time.get_ticks_msec()/1000.0,"position":actor.global_position,"rotation":actor.global_rotation,"event":event})
    var cutoff := Time.get_ticks_msec()/1000.0-duration
    while not samples.is_empty() and float(samples[0].t) < cutoff: samples.pop_front()
func record_elimination(actor: Node3D, target: String) -> void:
    record_frame(actor,"ELIMINATION:"+target)
func play_best_moment(actor: Node3D) -> void:
    if samples.size() < 2 or actor == null: return
    playback = true
    recording = false
    playback_time = 0.0
    _play(actor)
func _play(actor: Node3D) -> void:
    var elapsed := 0.0
    while playback and elapsed < duration:
        if samples.is_empty(): break
        var index := clampi(int(float(samples.size()-1)*elapsed/duration),0,samples.size()-1)
        actor.global_position = samples[index].position
        actor.global_rotation = samples[index].rotation
        elapsed += get_process_delta_time()
        await get_tree().process_frame
    playback = false
    recording = true
    playback_finished.emit()
func clear() -> void:
    samples.clear()
