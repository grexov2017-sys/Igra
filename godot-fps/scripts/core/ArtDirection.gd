extends RefCounted
class_name BlackTideArtDirection

const GRAPHITE := Color("#101824")
const CYAN := Color("#2EC4B6")
const AMBER := Color("#F59E0B")
const WHITE := Color("#E7EEF2")
const MUTED := Color("#8FA2B0")

static func apply_environment(environment: Environment) -> void:
    if environment == null:
        return
    environment.tonemap_mode = Environment.TONE_MAPPER_ACES
    environment.tonemap_exposure = 1.05
    environment.tonemap_white = 1.15
    environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
    environment.ambient_light_color = Color("#718493")
    environment.ambient_light_energy = 0.48
    environment.glow_enabled = true
    environment.glow_intensity = 0.18
    environment.glow_strength = 0.72
    environment.glow_bloom = 0.08

static func material(base: Color, metal: float = 0.25, rough: float = 0.62, emissive: bool = false) -> StandardMaterial3D:
    var result := StandardMaterial3D.new()
    result.albedo_color = base
    result.metallic = metal
    result.roughness = rough
    result.clearcoat_enabled = true
    result.clearcoat = 0.22
    result.clearcoat_roughness = 0.3
    if emissive:
        result.emission_enabled = true
        result.emission = base
        result.emission_energy_multiplier = 1.4
    return result

static func style_ui(root: Node) -> void:
    if root == null:
        return
    for child in root.get_children():
        if child is Button:
            var button := child as Button
            var normal := StyleBoxFlat.new()
            normal.bg_color = Color("#142432")
            normal.border_color = Color("#2EC4B6")
            normal.set_border_width_all(1)
            normal.set_corner_radius_all(10)
            normal.content_margin_left = 12
            normal.content_margin_right = 12
            normal.content_margin_top = 8
            normal.content_margin_bottom = 8
            var hover := normal.duplicate() as StyleBoxFlat
            hover.bg_color = Color("#1C3944")
            hover.border_color = Color("#F59E0B")
            button.add_theme_stylebox_override("normal", normal)
            button.add_theme_stylebox_override("hover", hover)
            button.add_theme_stylebox_override("pressed", hover)
            button.add_theme_color_override("font_color", WHITE)
            button.add_theme_color_override("font_hover_color", CYAN)
        elif child is PanelContainer:
            var panel_style := StyleBoxFlat.new()
            panel_style.bg_color = Color("#101824")
            panel_style.border_color = Color("#2EC4B6")
            panel_style.set_border_width_all(1)
            panel_style.set_corner_radius_all(12)
            child.add_theme_stylebox_override("panel", panel_style)
        style_ui(child)

static func shader_material(base: Color, metal: float = 0.45, rough: float = 0.55) -> ShaderMaterial:
    var shader := load("res://shaders/black_tide_pbr.gdshader") as Shader
    var result := ShaderMaterial.new()
    result.shader = shader
    result.set_shader_parameter("base_color", base)
    result.set_shader_parameter("metallic", metal)
    result.set_shader_parameter("roughness", rough)
    result.set_shader_parameter("rim_color", CYAN)
    result.set_shader_parameter("rim_strength", 0.42)
    result.set_shader_parameter("anisotropy_strength", 0.55 if metal > 0.6 else 0.12)
    return result
