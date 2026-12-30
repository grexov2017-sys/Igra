extends Node
class_name BlackTideKillcamRecorder

@export_range(1.0,10.0,0.5) var duration := 4.0
var samples: Array[Dictionary] = []
var recording := true
var playback := false
signal playback_started
signal playback_finished

func _camera_for(actor: Node3D) -> Camera3D:
    if actor is Camera3D:
        return actor as Camera3D
    var camera := actor.get_node_or_null("Head/Camera3D") as Camera3D
    if camera:
        return camera
    return actor.find_child("Camera3D",true,false) as Camera3D

func record_frame(actor: Node3D, event: String = "") -> void:
    if not recording or actor == null:
        return
    var now := Time.get_ticks_msec() / 1000.0
    var camera := _camera_for(actor)
    var sample := {
        "t": now,
        "position": actor.global_position,
        "rotation": actor.global_rotation,
        "event": event,
        "camera_transform": camera.global_transform if camera else actor.global_transform,
        "camera_fov": camera.fov if camera else 75.0
    }
    samples.append(sample)
    var cutoff := now - duration
    while not samples.is_empty() and float(samples[0].t) < cutoff:
        samples.pop_front()

func record_elimination(actor: Node3D, target: String) -> void:
    record_frame(actor,"ELIMINATION:"+target)

func play_best_moment(actor: Node3D) -> void:
    if playback or samples.size() < 2 or actor == null:
        return
    playback = true
    recording = false
    playback_started.emit()
    _play(actor)

func _play(actor: Node3D) -> void:
    var camera := _camera_for(actor)
    var saved_transform := camera.global_transform if camera else Transform3D.IDENTITY
    var saved_fov := camera.fov if camera else 75.0
    var saved_current := camera.current if camera else false
    if camera:
        camera.current = true
    var first_time := float(samples[0].t)
    var last_time := float(samples[samples.size()-1].t)
    var span := maxf(0.05,last_time-first_time)
    var elapsed := 0.0
    while playback and elapsed <= span:
        var target_time := first_time + minf(elapsed,span)
        var index := 0
        while index < samples.size()-2 and float(samples[index+1].t) < target_time:
            index += 1
        var a: Dictionary = samples[index]
        var b: Dictionary = samples[mini(index+1,samples.size()-1)]
        var interval := maxf(0.001,float(b.t)-float(a.t))
        var weight := clampf((target_time-float(a.t))/interval,0.0,1.0)
        if camera:
            var transform_a: Transform3D = a["camera_transform"]
            var transform_b: Transform3D = b["camera_transform"]
            camera.global_transform = transform_a.interpolate_with(transform_b,weight)
            camera.fov = lerpf(float(a["camera_fov"]),float(b["camera_fov"]),weight)
        else:
            var position_a: Vector3 = a["position"]
            var position_b: Vector3 = b["position"]
            var rotation_a: Vector3 = a["rotation"]
            var rotation_b: Vector3 = b["rotation"]
            actor.global_position = position_a.lerp(position_b,weight)
            actor.global_rotation = rotation_a.lerp(rotation_b,weight)
        elapsed += get_process_delta_time()
        await get_tree().process_frame
    if camera:
        camera.global_transform = saved_transform
        camera.fov = saved_fov
        camera.current = saved_current
    playback = false
    recording = true
    playback_finished.emit()

func clear() -> void:
    samples.clear()
