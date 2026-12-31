extends Node
class_name BlackTideMobilePerformanceMonitor

signal profile_changed(profile: String, fps: float)
signal sample_ready(metrics: Dictionary)

@export var sample_interval := 0.75
@export var low_fps_threshold := 42.0
@export var high_fps_threshold := 57.0

var current_profile := "balanced"
var elapsed := 0.0
var frame_accumulator := 0.0
var frame_count := 0
var last_metrics: Dictionary = {}

func _process(delta: float) -> void:
    frame_accumulator += delta
    frame_count += 1
    elapsed += delta
    if elapsed < sample_interval:
        return
    var fps := float(frame_count) / maxf(frame_accumulator, 0.001)
    var memory_mb := float(Performance.get_monitor(Performance.MEMORY_STATIC)) / 1048576.0
    var metrics := {
        "fps": snappedf(fps, 0.1),
        "memory_mb": snappedf(memory_mb, 0.1),
        "objects": int(Performance.get_monitor(Performance.OBJECT_COUNT)),
        "draw_calls": int(Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME)),
        "render_objects": int(Performance.get_monitor(Performance.RENDER_TOTAL_OBJECTS_IN_FRAME)),
        "viewport": get_viewport().get_visible_rect().size,
        "safe_area": DisplayServer.get_display_safe_area(),
        "device": OS.get_name(),
        "profile": current_profile
    }
    last_metrics = metrics
    _update_profile(fps)
    metrics["profile"] = current_profile
    sample_ready.emit(metrics)
    elapsed = 0.0
    frame_accumulator = 0.0
    frame_count = 0

func _update_profile(fps: float) -> void:
    var next_profile := current_profile
    if fps < low_fps_threshold:
        next_profile = "performance"
    elif fps > high_fps_threshold:
        next_profile = "quality"
    else:
        next_profile = "balanced"
    if next_profile != current_profile:
        current_profile = next_profile
        profile_changed.emit(current_profile, fps)

func get_report() -> Dictionary:
    return last_metrics.duplicate(true)

static func classify_viewport(size: Vector2) -> String:
    if size.x <= 0.0 or size.y <= 0.0:
        return "unknown"
    var aspect := maxf(size.x, size.y) / maxf(1.0, minf(size.x, size.y))
    if aspect > 2.15:
        return "ultra_wide"
    if aspect < 1.48:
        return "portrait_or_compact"
    return "landscape"
