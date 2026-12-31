extends SceneTree

const ThemeHelper = preload("res://scripts/ui/ThemeHelper.gd")
const IconAtlas = preload("res://scripts/ui/IconAtlasGenerator.gd")

func _initialize() -> void:
    call_deferred("_run")

func _run() -> void:
    var root_control := Control.new()
    root.add_child(root_control)
    var panel := PanelContainer.new()
    root_control.add_child(panel)
    var button := Button.new()
    button.text = "BLACK TIDE"
    panel.add_child(button)
    ThemeHelper.apply_to_screen(root_control)
    var panel_style := panel.get_theme_stylebox("panel") as StyleBoxFlat
    var button_style := button.get_theme_stylebox("normal") as StyleBoxFlat
    var icon := IconAtlas.icon_texture("theme_validation")
    var rarity_card := PanelContainer.new()
    root_control.add_child(rarity_card)
    ThemeHelper.apply_rarity_card(rarity_card, "legendary")
    var rarity_style := rarity_card.get_theme_stylebox("panel") as StyleBoxTexture
    var rarity_texture := rarity_style.texture as GradientTexture2D if rarity_style else null
    if panel_style == null or not is_equal_approx(panel_style.bg_color.a,0.62) or panel_style.get_corner_radius(CORNER_TOP_LEFT) != 18:
        push_error("BLACK TIDE glass panel theme is not applied")
        quit(1)
        return
    if button_style == null or button_style.get_corner_radius(CORNER_TOP_LEFT) != 18 or icon.get_width() != 256 or icon.get_height() != 256:
        push_error("BLACK TIDE button/icon theme is incomplete")
        quit(1)
        return
    if rarity_texture == null or rarity_texture.width != 256 or rarity_texture.height != 256 or rarity_style.draw_center == false:
        push_error("BLACK TIDE rarity gradient frame is incomplete")
        quit(1)
        return
    var themed_screens := [
        "res://scripts/ui/Lobby3D.gd",
        "res://scripts/weapons/WeaponInspector3D.gd",
        "res://scripts/ui/ItemUpgradeMenu.gd",
        "res://scripts/ui/MasteryMenu.gd",
        "res://scripts/ui/GloryRoadMenu.gd",
        "res://scripts/ui/ProfileAndOperationsMenu.gd",
        "res://scripts/ui/SettingsMenu.gd",
        "res://scripts/ui/BattleHUD.gd"
    ]
    for path in themed_screens:
        var source := FileAccess.get_file_as_string(path)
        if not source.contains("ThemeHelper.apply_to_screen(self)"):
            push_error("Shared theme is not connected to " + path)
            quit(1)
            return
    print("BLACK TIDE SHARED THEME TESTS PASSED")
    quit(0)
