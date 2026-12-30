extends Control
class_name BlackTideGPS

signal destination_selected(world_position: Vector3)

var full_screen = false
var map_center = Vector2(0.5, 0.5)
var route_points: PackedVector2Array = PackedVector2Array()
var destination = Vector2(0.72, 0.28)
var map_size = Vector2(220.0, 220.0)
var world_origin = Vector3(-110, 0, -110)

func _ready() -> void:
    mouse_filter = Control.MOUSE_FILTER_STOP
    custom_minimum_size = Vector2(210, 170)
    set_process_input(true)

func _draw() -> void:
    var rect = Rect2(Vector2.ZERO, size)
    draw_rect(rect, Color(0.035, 0.075, 0.08, 0.94), true)
    var scale = Vector2(size.x / 220.0, size.y / 220.0)
    for i in range(5):
        var x = 20.0 + i * 44.0
        draw_line(Vector2(x, 0), Vector2(x, size.y), Color(0.18, 0.28, 0.27), 1.0)
        draw_line(Vector2(0, x), Vector2(size.x, x), Color(0.18, 0.28, 0.27), 1.0)
    draw_line(Vector2(size.x * 0.5, 0), Vector2(size.x * 0.5, size.y), Color(0.36, 0.4, 0.38), 5.0)
    draw_line(Vector2(size.x * 0.18, size.y * 0.08), Vector2(size.x * 0.18, size.y * 0.92), Color(0.36, 0.4, 0.38), 4.0)
    draw_line(Vector2(size.x * 0.82, size.y * 0.08), Vector2(size.x * 0.82, size.y * 0.92), Color(0.36, 0.4, 0.38), 4.0)
    if route_points.size() > 1:
        draw_polyline(route_points, Color(0.15, 0.86, 0.95), 3.0, true)
    draw_circle(Vector2(size.x * 0.5, size.y * 0.5), 5.0, Color(0.3, 0.9, 0.48))
    draw_circle(destination * size, 5.0, Color(1.0, 0.65, 0.16))
    draw_string(ThemeDB.fallback_font, Vector2(8, size.y - 8), "© OpenStreetMap contributors", HORIZONTAL_ALIGNMENT_LEFT, -1, 10, Color(0.86, 0.9, 0.88))

func _gui_input(event: InputEvent) -> void:
    if event is InputEventMouseButton and event.pressed:
        _select_point(event.position)
    elif event is InputEventScreenTouch and event.pressed:
        _select_point(event.position)

func _select_point(point: Vector2) -> void:
    destination = Vector2(clampf(point.x / maxf(size.x, 1.0), 0.0, 1.0), clampf(point.y / maxf(size.y, 1.0), 0.0, 1.0))
    route_points = PackedVector2Array([Vector2(size.x * 0.5, size.y * 0.5), destination * size])
    var world = world_origin + Vector3(destination.x * map_size.x, 0, destination.y * map_size.y)
    destination_selected.emit(world)
    queue_redraw()

func set_full_screen(enabled: bool) -> void:
    full_screen = enabled
    if enabled:
        set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
        z_index = 100
    else:
        set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT)
        position = Vector2(-12, 94)
        size = Vector2(210, 170)
        z_index = 10
    queue_redraw()
