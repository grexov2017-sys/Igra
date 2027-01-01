extends RefCounted
class_name BlackTideIconAtlasGenerator

static var cache: Dictionary = {}

static func icon_texture(key: String, tint: Color = Color(0.9, 0.7, 0.3)) -> Texture2D:
    var cache_key := key.to_lower() + "_" + str(tint)
    if cache.has(cache_key):
        return cache[cache_key]
    var image := Image.create(48, 48, false, Image.FORMAT_RGBA8)
    image.fill(Color(0, 0, 0, 0))
    _draw_frame(image, tint)
    _draw_symbol(image, key.to_lower(), tint)
    image.generate_mipmaps()
    var texture := ImageTexture.create_from_image(image)
    cache[cache_key] = texture
    return texture

static func _draw_frame(image: Image, tint: Color) -> void:
    _rect_outline(image, 3, 3, 42, 42, Color(tint.r, tint.g, tint.b, 0.34), 1)
    _line(image, Vector2(9, 5), Vector2(39, 5), tint, 2)
    _line(image, Vector2(9, 43), Vector2(39, 43), Color(tint.r, tint.g, tint.b, 0.62), 1)

static func _draw_symbol(image: Image, raw_key: String, tint: Color) -> void:
    var key := raw_key
    var ink := Color("#e8f4f6")
    if key.contains("fire") or key.contains("огонь") or key.contains("shoot"):
        _polygon(image, [Vector2(12, 27), Vector2(25, 10), Vector2(24, 21), Vector2(36, 18), Vector2(21, 38), Vector2(22, 27)], tint)
    elif key.contains("aim") or key.contains("прицел"):
        _circle_outline(image, Vector2(24, 24), 14, ink, 2)
        _circle_outline(image, Vector2(24, 24), 5, tint, 2)
        _line(image, Vector2(24, 5), Vector2(24, 15), ink, 2)
        _line(image, Vector2(24, 33), Vector2(24, 43), ink, 2)
        _line(image, Vector2(5, 24), Vector2(15, 24), ink, 2)
        _line(image, Vector2(33, 24), Vector2(43, 24), ink, 2)
    elif key.contains("reload") or key.contains("перез"):
        _arc(image, Vector2(24, 24), 14, 0.4, 5.4, tint, 3)
        _polygon(image, [Vector2(34, 8), Vector2(41, 18), Vector2(29, 17)], ink)
    elif key.contains("grenade") or key.contains("гранат"):
        _circle_outline(image, Vector2(24, 27), 11, ink, 2)
        _rect_outline(image, 20, 10, 8, 7, tint, 2)
        _line(image, Vector2(24, 10), Vector2(30, 5), tint, 2)
    elif key.contains("settings") or key.contains("настрой"):
        _gear(image, tint)
    elif key.contains("map") or key.contains("gps") or key.contains("карта"):
        _polygon(image, [Vector2(7, 12), Vector2(18, 8), Vector2(30, 13), Vector2(41, 8), Vector2(41, 35), Vector2(30, 40), Vector2(18, 35), Vector2(7, 40)], ink)
        _line(image, Vector2(18, 8), Vector2(18, 35), tint, 2)
        _line(image, Vector2(30, 13), Vector2(30, 40), tint, 2)
    elif key.contains("shop") or key.contains("store") or key.contains("магаз"):
        _rect_outline(image, 10, 17, 28, 23, ink, 2)
        _line(image, Vector2(8, 17), Vector2(40, 17), tint, 3)
        _arc(image, Vector2(24, 16), 10, PI, TAU, ink, 2)
    elif key.contains("weapon") or key.contains("rifle") or key.contains("оруж"):
        _line(image, Vector2(8, 29), Vector2(38, 17), ink, 5)
        _line(image, Vector2(17, 26), Vector2(14, 36), tint, 4)
        _line(image, Vector2(30, 20), Vector2(34, 26), tint, 3)
    elif key.contains("shield") or key.contains("брон"):
        _polygon(image, [Vector2(24, 7), Vector2(39, 13), Vector2(36, 31), Vector2(24, 41), Vector2(12, 31), Vector2(9, 13)], tint)
        _line(image, Vector2(24, 13), Vector2(24, 35), ink, 2)
    elif key.contains("team") or key.contains("clan") or key.contains("клан"):
        _circle_outline(image, Vector2(17, 17), 6, ink, 2)
        _circle_outline(image, Vector2(32, 19), 5, tint, 2)
        _arc(image, Vector2(17, 37), 11, PI, TAU, ink, 3)
        _arc(image, Vector2(32, 37), 9, PI, TAU, tint, 2)
    else:
        _star(image, tint)
    _circle(image, Vector2(39, 9), 2, tint)

static func _line(image: Image, a: Vector2, b: Vector2, color: Color, width: int = 1) -> void:
    var steps := maxi(1, int(a.distance_to(b) * 1.5))
    for i in range(steps + 1):
        var point := a.lerp(b, float(i) / float(steps))
        _circle(image, point, width, color)

static func _circle(image: Image, center: Vector2, radius: float, color: Color) -> void:
    var r := int(ceil(radius))
    for y in range(int(center.y) - r, int(center.y) + r + 1):
        for x in range(int(center.x) - r, int(center.x) + r + 1):
            if x >= 0 and y >= 0 and x < 48 and y < 48 and Vector2(x, y).distance_to(center) <= radius:
                image.set_pixel(x, y, color)

static func _circle_outline(image: Image, center: Vector2, radius: float, color: Color, width: int) -> void:
    for degree in range(0, 361, 3):
        var angle := deg_to_rad(float(degree))
        _circle(image, center + Vector2(cos(angle), sin(angle)) * radius, width, color)

static func _rect_outline(image: Image, x: int, y: int, w: int, h: int, color: Color, width: int) -> void:
    _line(image, Vector2(x, y), Vector2(x + w, y), color, width)
    _line(image, Vector2(x + w, y), Vector2(x + w, y + h), color, width)
    _line(image, Vector2(x + w, y + h), Vector2(x, y + h), color, width)
    _line(image, Vector2(x, y + h), Vector2(x, y), color, width)

static func _polygon(image: Image, points: Array, color: Color) -> void:
    if points.size() < 2:
        return
    for i in range(points.size()):
        _line(image, points[i], points[(i + 1) % points.size()], color, 2)

static func _arc(image: Image, center: Vector2, radius: float, start: float, finish: float, color: Color, width: int) -> void:
    var steps := maxi(8, int(absf(finish - start) * radius))
    for i in range(steps + 1):
        var angle := lerpf(start, finish, float(i) / float(steps))
        _circle(image, center + Vector2(cos(angle), sin(angle)) * radius, width, color)

static func _gear(image: Image, color: Color) -> void:
    _circle_outline(image, Vector2(24, 24), 12, color, 3)
    _circle_outline(image, Vector2(24, 24), 5, Color("#e8f4f6"), 2)
    for i in range(8):
        var angle := float(i) * PI / 4.0
        _line(image, Vector2(24, 24) + Vector2(cos(angle), sin(angle)) * 13, Vector2(24, 24) + Vector2(cos(angle), sin(angle)) * 18, color, 3)

static func _star(image: Image, color: Color) -> void:
    var points: Array = []
    for i in range(10):
        var radius := 16.0 if i % 2 == 0 else 7.0
        var angle := -PI / 2.0 + float(i) * PI / 5.0
        points.append(Vector2(24, 24) + Vector2(cos(angle), sin(angle)) * radius)
    _polygon(image, points, color)
