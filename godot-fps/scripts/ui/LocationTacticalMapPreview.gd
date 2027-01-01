extends Control
class_name BlackTideLocationTacticalMapPreview

const BACKGROUND := Color("#07131b")
const GRID := Color("#17313b")
const WALL := Color("#55717b")
const COVER := Color("#a5b4b8")
const ROUTE := Color("#25c7d9")
const OBJECTIVE := Color("#f3a544")

var map_id := "harbor":
    set(value):
        map_id = value
        queue_redraw()

const LAYOUTS := {
    "shlyuz": [[0.08,0.12,0.26,0.22],[0.42,0.08,0.18,0.32],[0.68,0.13,0.23,0.20],[0.12,0.60,0.22,0.22],[0.43,0.57,0.19,0.25],[0.72,0.59,0.17,0.23]],
    "harbor": [[0.05,0.12,0.30,0.18],[0.05,0.40,0.30,0.17],[0.65,0.12,0.28,0.18],[0.65,0.42,0.28,0.18],[0.36,0.72,0.28,0.12]],
    "desert": [[0.12,0.16,0.18,0.18],[0.68,0.14,0.20,0.17],[0.40,0.38,0.20,0.22],[0.12,0.68,0.20,0.16],[0.69,0.67,0.19,0.16]],
    "snow": [[0.08,0.12,0.30,0.27],[0.62,0.10,0.27,0.24],[0.39,0.39,0.22,0.24],[0.10,0.69,0.25,0.17],[0.65,0.68,0.25,0.18]],
    "rooftops": [[0.08,0.08,0.28,0.28],[0.63,0.08,0.28,0.28],[0.08,0.64,0.28,0.25],[0.63,0.64,0.28,0.25],[0.42,0.39,0.16,0.22]],
    "factory": [[0.07,0.12,0.36,0.26],[0.57,0.10,0.34,0.20],[0.07,0.60,0.34,0.24],[0.59,0.54,0.32,0.30]],
    "night_dock": [[0.05,0.10,0.22,0.70],[0.34,0.16,0.25,0.24],[0.34,0.59,0.25,0.22],[0.68,0.10,0.26,0.70]],
    "range": [[0.08,0.12,0.84,0.10],[0.08,0.38,0.84,0.10],[0.08,0.64,0.84,0.10],[0.42,0.80,0.16,0.08]],
    "bunker": [[0.08,0.12,0.84,0.12],[0.08,0.35,0.22,0.30],[0.39,0.35,0.22,0.30],[0.70,0.35,0.22,0.30],[0.08,0.78,0.84,0.10]],
    "oil_rig": [[0.08,0.10,0.84,0.14],[0.13,0.37,0.18,0.24],[0.41,0.37,0.18,0.24],[0.69,0.37,0.18,0.24],[0.08,0.76,0.84,0.12]],
    "monastery": [[0.10,0.10,0.80,0.13],[0.10,0.76,0.80,0.13],[0.10,0.23,0.13,0.53],[0.77,0.23,0.13,0.53],[0.38,0.35,0.24,0.30]],
    "station": [[0.08,0.12,0.84,0.15],[0.08,0.40,0.84,0.15],[0.08,0.68,0.84,0.15],[0.35,0.27,0.08,0.13],[0.58,0.55,0.08,0.13]],
    "jungle": [[0.08,0.12,0.22,0.22],[0.69,0.12,0.22,0.22],[0.37,0.35,0.26,0.28],[0.08,0.68,0.22,0.20],[0.69,0.68,0.22,0.20]],
    "dam": [[0.08,0.08,0.84,0.14],[0.08,0.78,0.84,0.14],[0.18,0.27,0.12,0.46],[0.70,0.27,0.12,0.46],[0.40,0.36,0.20,0.28]],
    "cyber_lab": [[0.08,0.10,0.24,0.24],[0.68,0.10,0.24,0.24],[0.08,0.66,0.24,0.24],[0.68,0.66,0.24,0.24],[0.39,0.34,0.22,0.32]],
    "old_town": [[0.08,0.10,0.18,0.30],[0.37,0.10,0.24,0.18],[0.73,0.10,0.18,0.30],[0.08,0.60,0.18,0.30],[0.73,0.60,0.18,0.30],[0.37,0.68,0.24,0.18]],
    "airport": [[0.06,0.10,0.28,0.22],[0.66,0.10,0.28,0.22],[0.06,0.68,0.28,0.22],[0.66,0.68,0.28,0.22],[0.40,0.40,0.20,0.20]],
    "chemical": [[0.10,0.12,0.18,0.18],[0.41,0.10,0.18,0.18],[0.72,0.12,0.18,0.18],[0.10,0.67,0.18,0.18],[0.41,0.69,0.18,0.18],[0.72,0.67,0.18,0.18]],
    "stadium": [[0.10,0.08,0.80,0.12],[0.10,0.80,0.80,0.12],[0.10,0.20,0.12,0.60],[0.78,0.20,0.12,0.60],[0.36,0.32,0.28,0.36]],
    "sawmill": [[0.08,0.12,0.30,0.22],[0.62,0.12,0.30,0.22],[0.08,0.66,0.30,0.22],[0.62,0.66,0.30,0.22],[0.42,0.37,0.16,0.25]],
    "citadel": [[0.10,0.10,0.80,0.14],[0.10,0.76,0.80,0.14],[0.10,0.24,0.14,0.52],[0.76,0.24,0.14,0.52],[0.39,0.34,0.22,0.32]]
}

func _ready() -> void:
    custom_minimum_size = Vector2(520, 270)
    size_flags_horizontal = Control.SIZE_EXPAND_FILL

func _draw() -> void:
    var area := Rect2(Vector2.ZERO, size)
    draw_rect(area, BACKGROUND, true)
    var step := 24.0
    var x := 0.0
    while x <= size.x:
        draw_line(Vector2(x, 0), Vector2(x, size.y), GRID, 1.0)
        x += step
    var y := 0.0
    while y <= size.y:
        draw_line(Vector2(0, y), Vector2(size.x, y), GRID, 1.0)
        y += step
    var inset := Rect2(Vector2(12, 12), size - Vector2(24, 24))
    draw_rect(inset, WALL, false, 2.0)
    var blocks: Array = LAYOUTS.get(map_id, LAYOUTS["harbor"])
    for item in blocks:
        var block := Rect2(inset.position + Vector2(float(item[0]), float(item[1])) * inset.size, Vector2(float(item[2]), float(item[3])) * inset.size)
        draw_rect(block, Color("#243d47"), true)
        draw_rect(block, COVER, false, 1.5)
        draw_line(block.position + Vector2(5, 5), block.end - Vector2(5, 5), Color("#3d5962"), 1.0)
    var center := inset.get_center()
    draw_line(Vector2(inset.position.x, center.y), Vector2(inset.end.x, center.y), ROUTE, 2.0)
    draw_line(Vector2(center.x, inset.position.y), Vector2(center.x, inset.end.y), ROUTE, 2.0)
    var a := inset.position + Vector2(inset.size.x * 0.18, inset.size.y * 0.50)
    var b := inset.position + Vector2(inset.size.x * 0.82, inset.size.y * 0.50)
    draw_circle(a, 8.0, OBJECTIVE)
    draw_circle(b, 8.0, OBJECTIVE)
    draw_string(ThemeDB.fallback_font, a + Vector2(-4, -13), "A", HORIZONTAL_ALIGNMENT_LEFT, -1, 13, OBJECTIVE)
    draw_string(ThemeDB.fallback_font, b + Vector2(-4, -13), "B", HORIZONTAL_ALIGNMENT_LEFT, -1, 13, OBJECTIVE)
