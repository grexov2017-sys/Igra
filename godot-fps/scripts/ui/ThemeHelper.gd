extends RefCounted
class_name BlackTideThemeHelper

const PANEL_COLOR := Color(16.0 / 255.0, 24.0 / 255.0, 38.0 / 255.0, 0.62)
const CYAN := Color("#25c7d9")
const AMBER := Color("#f3a544")
const TEXT := Color("#edf5f7")
const MUTED := Color("#9bb0bd")
static var _msdf_font: Font

static func apply_to_screen(root: Node) -> void:
    if not is_instance_valid(root):
        return
    var theme := Theme.new()
    theme.default_font_size = 16
    if _font():
        theme.default_font = _font()
    if root is Control:
        (root as Control).theme = theme
    else:
        for child in root.get_children():
            if child is Control:
                (child as Control).theme = theme
    _style_tree(root)

static func _font() -> Font:
    if _msdf_font:
        return _msdf_font
    for path in ["res://assets/fonts/Inter-Medium.msdf", "res://assets/fonts/Roboto-Medium.msdf", "res://assets/fonts/Roboto-Medium.ttf", "res://assets/fonts/Inter-Medium.ttf"]:
        if ResourceLoader.exists(path):
            var candidate := load(path) as FontFile
            if candidate:
                if path.ends_with(".msdf"):
                    candidate.msdf = true
                _msdf_font = candidate
                return _msdf_font
    return null

static func _style_tree(parent: Node) -> void:
    for child in parent.get_children():
        if child is PanelContainer or child is Panel:
            var rarity := _rarity_for(child)
            var panel_style: StyleBox = rarity_style(rarity) if not rarity.is_empty() else _glass_panel_style()
            child.add_theme_stylebox_override("panel", panel_style)
        elif child is Button:
            _style_button(child as Button)
        elif child is Label:
            var label := child as Label
            label.add_theme_color_override("font_color", TEXT)
            label.add_theme_color_override("font_shadow_color", Color(0.0, 0.0, 0.0, 0.72))
            label.add_theme_constant_override("shadow_offset_x", 1)
            label.add_theme_constant_override("shadow_offset_y", 1)
        if child.get_child_count() > 0:
            _style_tree(child)

static func _button_style(bg: Color, edge: Color, glow: Color, pressed: bool = false) -> StyleBoxFlat:
    var style := StyleBoxFlat.new()
    style.bg_color = bg
    style.border_color = edge
    style.set_border_width_all(1)
    style.border_width_bottom = 2 if not pressed else 1
    style.set_corner_radius_all(9)
    style.corner_detail = 4
    style.content_margin_left = 12
    style.content_margin_right = 12
    style.content_margin_top = 9
    style.content_margin_bottom = 9
    style.shadow_color = glow
    style.shadow_size = 5 if not pressed else 1
    style.shadow_offset = Vector2(0, 2 if not pressed else 0)
    return style

static func _style_button(button: Button) -> void:
    var rarity := str(button.get_meta("rarity", ""))
    var edge := rarity_color(rarity) if not rarity.is_empty() else Color("#267e91")
    var normal := _button_style(Color(0.025, 0.052, 0.078, 0.94), edge.darkened(0.12), Color(0.0, 0.55, 0.72, 0.18))
    var hover := _button_style(Color(0.045, 0.13, 0.17, 0.98), CYAN, Color(0.05, 0.75, 0.9, 0.36))
    var pressed := _button_style(Color(0.09, 0.12, 0.14, 1.0), AMBER, Color(0.9, 0.42, 0.08, 0.24), true)
    var disabled := _button_style(Color(0.035, 0.045, 0.055, 0.68), Color(0.3, 0.36, 0.4, 0.45), Color.TRANSPARENT, true)
    button.expand_icon = true
    button.add_theme_constant_override("icon_max_width", 48 if _is_fire_button(button) else 28)
    button.add_theme_stylebox_override("normal", normal)
    button.add_theme_stylebox_override("hover", hover)
    button.add_theme_stylebox_override("pressed", pressed)
    button.add_theme_stylebox_override("hover_pressed", pressed)
    button.add_theme_stylebox_override("focus", hover)
    button.add_theme_stylebox_override("disabled", disabled)
    button.add_theme_color_override("font_color", TEXT)
    button.add_theme_color_override("font_hover_color", Color("#ffffff"))
    button.add_theme_color_override("font_pressed_color", AMBER)
    button.add_theme_color_override("font_disabled_color", MUTED.darkened(0.35))
    button.add_theme_color_override("icon_normal_color", TEXT)
    button.add_theme_color_override("icon_hover_color", Color("#ffffff"))
    button.add_theme_color_override("icon_pressed_color", AMBER)
    button.add_theme_font_size_override("font_size", 15)
    button.add_theme_constant_override("outline_size", 1)
    button.add_theme_color_override("font_outline_color", Color(0.0, 0.0, 0.0, 0.78))
    if not rarity.is_empty():
        button.add_theme_stylebox_override("normal", rarity_style(rarity))

static func _is_fire_button(button: Button) -> bool:
    var key := str(button.name).to_lower()
    return key.contains("fire") or key.contains("огонь") or key.contains("стрел")

static func _glass_panel_style() -> StyleBoxFlat:
    var style := StyleBoxFlat.new()
    style.bg_color = PANEL_COLOR
    style.border_color = Color(0.13, 0.55, 0.68, 0.88)
    style.set_border_width_all(1)
    style.border_width_bottom = 2
    style.set_corner_radius_all(10)
    style.corner_detail = 4
    style.content_margin_left = 14
    style.content_margin_right = 14
    style.content_margin_top = 12
    style.content_margin_bottom = 12
    return style

static func rarity_color(rarity: String) -> Color:
    match rarity.to_lower():
        "common", "обычное", "обычный": return Color("#9bb0bd")
        "rare", "редкое", "редкий": return Color("#35a7e8")
        "epic", "эпическое", "эпический": return Color("#a56be8")
        "legendary", "легендарное", "легендарный": return Color("#f3a544")
        "mythic", "мифическое", "мифический": return Color("#ed526a")
    return Color("#9bb0bd")

static func rarity_gradient_texture(rarity: String) -> GradientTexture2D:
    var color := rarity_color(rarity)
    var gradient := Gradient.new()
    gradient.set_color(0, Color(0.025, 0.045, 0.068, 0.98))
    gradient.set_color(1, color.darkened(0.38))
    gradient.add_point(0.72, color.darkened(0.12))
    gradient.add_point(0.9, color.lightened(0.28))
    gradient.add_point(0.97, color)
    var texture := GradientTexture2D.new()
    texture.gradient = gradient
    texture.width = 256
    texture.height = 256
    texture.fill = GradientTexture2D.FILL_RADIAL
    texture.fill_from = Vector2(0.5, 0.5)
    texture.fill_to = Vector2(0.5, 0.02)
    texture.repeat = GradientTexture2D.REPEAT_NONE
    return texture

static func rarity_style(rarity: String) -> StyleBoxTexture:
    var style := StyleBoxTexture.new()
    style.texture = rarity_gradient_texture(rarity)
    style.texture_margin_left = 7.0
    style.texture_margin_top = 7.0
    style.texture_margin_right = 7.0
    style.texture_margin_bottom = 7.0
    style.draw_center = true
    style.modulate_color = Color(1.0, 1.0, 1.0, 0.96)
    style.content_margin_left = 14.0
    style.content_margin_right = 14.0
    style.content_margin_top = 12.0
    style.content_margin_bottom = 12.0
    return style

static func apply_rarity_card(card: Control, rarity: String) -> void:
    if not is_instance_valid(card):
        return
    card.set_meta("rarity", rarity.to_lower())
    if card is PanelContainer or card is Panel:
        card.add_theme_stylebox_override("panel", rarity_style(rarity))
    elif card is Button:
        var rarity_box := rarity_style(rarity)
        (card as Button).add_theme_stylebox_override("normal", rarity_box)
        (card as Button).add_theme_stylebox_override("hover", rarity_box)
        (card as Button).add_theme_stylebox_override("pressed", rarity_box)
        (card as Button).add_theme_stylebox_override("focus", rarity_box)

static func _rarity_for(node: Node) -> String:
    if node.has_meta("rarity"):
        return str(node.get_meta("rarity"))
    var key := str(node.name).to_lower()
    for rarity in ["mythic", "legendary", "epic", "rare", "common"]:
        if key.contains(rarity):
            return rarity
    return _rarity_in_descendants(node)

static func _rarity_in_descendants(node: Node) -> String:
    for child in node.get_children():
        if child.has_meta("rarity"):
            return str(child.get_meta("rarity"))
        if child is Label or child is Button:
            var content: String = str((child as Control).get("text")).to_lower()
            if content.contains("миф") or content.contains("myth"):
                return "mythic"
            if content.contains("легенд") or content.contains("legend"):
                return "legendary"
            if content.contains("эпич") or content.contains("epic"):
                return "epic"
            if content.contains("редк") or content.contains("rare"):
                return "rare"
            if content.contains("обыч") or content.contains("common"):
                return "common"
        var nested := _rarity_in_descendants(child)
        if not nested.is_empty():
            return nested
    return ""
