extends Node
class_name BlackTideMobilePerformanceGuard

signal profile_applied(profile: String, fps: float, render_scale: float)
@export var target_fps := 60.0
@export var sample_period := 2.0
@export var thermal_guard := true
var render_scale := 1.0
var particle_budget := 1.0
var shadow_distance := 80.0
var _elapsed := 0.0
var _samples: Array[float] = []
var _profile := "balanced"

func _process(delta: float) -> void:
    _elapsed += delta
    if _elapsed < sample_period:
        return
    _elapsed = 0.0
    var fps := Engine.get_frames_per_second()
    _samples.append(fps)
    if _samples.size() > 5:
        _samples.pop_front()
    var mean := 0.0
    for sample in _samples:
        mean += sample
    mean /= float(maxi(1,_samples.size()))
    _poll_thermal_bridge()
    _adapt(mean)

func _adapt(fps: float) -> void:
    var next := "balanced"
    if fps < 42.0:
        next = "performance"
    elif fps > 57.0:
        next = "quality"
    if next == _profile:
        return
    _profile = next
    match next:
        "performance":
            render_scale = 0.78
            particle_budget = 0.45
            shadow_distance = 34.0
        "quality":
            render_scale = 1.0
            particle_budget = 1.0
            shadow_distance = 80.0
        _:
            render_scale = 0.9
            particle_budget = 0.7
            shadow_distance = 55.0
    _apply_to_viewports()
    profile_applied.emit(_profile, fps, render_scale)

func _apply_to_viewports() -> void:
    var viewport := get_viewport()
    if viewport:
        viewport.scaling_3d_scale = render_scale
    var lights := get_tree().get_nodes_in_group("adaptive_shadow")
    for item in lights:
        if item is DirectionalLight3D:
            item.directional_shadow_max_distance = shadow_distance
    var fx := get_node_or_null("/root/BlackTide/CombatFX")
    if fx:
        fx.set_meta("particle_budget", particle_budget)
        fx.set_meta("decal_budget", particle_budget)

func _poll_thermal_bridge() -> void:
    if not thermal_guard or OS.get_name() != "Android":
        return
    # Godot 4.4 does not expose OS.get_thermal_state(); accept it when a newer
    # runtime or a platform plugin provides it, otherwise query the optional
    # BLACK TIDE Android bridge (PowerManager thermal status 0..6).
    if OS.has_method("get_thermal_state"):
        var os_state: Variant = OS.call("get_thermal_state")
        report_thermal_state(_thermal_state_is_serious(os_state))
        return
    if Engine.has_singleton("BlackTideThermal"):
        var bridge: Object = Engine.get_singleton("BlackTideThermal")
        if bridge != null and bridge.has_method("get_thermal_state"):
            report_thermal_state(_thermal_state_is_serious(bridge.call("get_thermal_state")))

func _thermal_state_is_serious(state: Variant) -> bool:
    if state is int or state is float:
        return int(state) >= 3
    var normalized := str(state).to_lower()
    return normalized in ["serious", "severe", "critical", "emergency", "shutdown"]

func report_thermal_state(serious: bool) -> void:
    if thermal_guard and serious:
        _profile = "thermal"
        render_scale = 0.72
        particle_budget = 0.35
        shadow_distance = 24.0
        _apply_to_viewports()
        profile_applied.emit(_profile, Engine.get_frames_per_second(), render_scale)
