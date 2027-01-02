extends SceneTree

const RecorderScript = preload("res://scripts/core/KillcamRecorder.gd")

func _initialize() -> void:
    call_deferred("_run")

func _run() -> void:
    var scene := Node3D.new()
    scene.name = "KillcamTestScene"
    root.add_child(scene)
    current_scene = scene

    var actor := CharacterBody3D.new()
    actor.name = "TestOperator"
    scene.add_child(actor)
    var camera := Camera3D.new()
    camera.name = "Camera3D"
    camera.current = true
    actor.add_child(camera)

    var recorder := RecorderScript.new()
    recorder.name = "KillcamRecorder"
    scene.add_child(recorder)

    recorder.record_frame(actor)
    await create_timer(0.08).timeout
    actor.global_position = Vector3(1.0, 0.0, -2.0)
    camera.position = Vector3(0.2, 1.5, 0.1)
    recorder.record_elimination(actor, "BOT_01")
    await create_timer(0.08).timeout
    actor.global_position = Vector3(2.0, 0.0, -3.0)
    recorder.record_frame(actor)

    if recorder.samples.size() < 3 or not str(recorder.samples[1].get("event", "")).begins_with("ELIMINATION:"):
        push_error("Killcam did not retain the elimination event in its rolling replay buffer")
        quit(1)
        return

    var saved_transform := camera.global_transform
    var saved_fov := camera.fov
    var saved_current := camera.current
    recorder.play_best_moment(actor)
    while bool(recorder.get("playback")):
        await process_frame
    if camera.global_transform.origin.distance_to(saved_transform.origin) > 0.001:
        push_error("Killcam did not restore the operator camera position after playback")
        quit(1)
        return
    if absf(camera.fov - saved_fov) > 0.001 or camera.current != saved_current:
        push_error("Killcam did not restore camera FOV/current state after playback")
        quit(1)
        return
    if bool(recorder.get("recording")) == false:
        push_error("Killcam recorder did not resume rolling capture after playback")
        quit(1)
        return

    print("BLACK TIDE KILLCAM REPLAY TESTS PASSED")
    scene.queue_free()
    await process_frame
    quit(0)
