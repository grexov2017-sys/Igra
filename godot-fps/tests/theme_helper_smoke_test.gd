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
    if button.icon != null:
        push_error("Shared theme must not stamp a placeholder icon onto every action")
        quit(1)
        return
    var explicit_icon_button := Button.new()
    explicit_icon_button.icon = icon
    root_control.add_child(explicit_icon_button)
    ThemeHelper.apply_to_screen(root_control)
    if explicit_icon_button.icon != icon:
        push_error("Shared theme replaced a screen-specific semantic icon")
        quit(1)
        return
    if rarity_texture == null or rarity_texture.width != 256 or rarity_texture.height != 256 or rarity_style.draw_center == false:
        push_error("BLACK TIDE rarity gradient frame is incomplete")
        quit(1)
        return
    var inferred_card := PanelContainer.new()
    var inferred_label := Label.new()
    inferred_label.text = "Легендарная награда"
    inferred_card.add_child(inferred_label)
    root_control.add_child(inferred_card)
    ThemeHelper.apply_to_screen(root_control)
    var inferred_style := inferred_card.get_theme_stylebox("panel") as StyleBoxTexture
    if inferred_style == null or not inferred_style.texture is GradientTexture2D:
        push_error("Rarity gradient was not inferred from an item card label")
        quit(1)
        return
    var rarity_names := ["Обычное", "Редкое", "Эпическое", "Легендарное", "Мифическое"]
    var rarity_colors: Array[Color] = []
    for rarity_name in rarity_names:
        var rarity_color: Color = ThemeHelper.rarity_color(rarity_name)
        if rarity_color.a < 0.99:
            push_error("Rarity color is not opaque for " + rarity_name)
            quit(1)
            return
        rarity_colors.append(rarity_color)
        var test_card := PanelContainer.new()
        root_control.add_child(test_card)
        ThemeHelper.apply_rarity_card(test_card, rarity_name)
        var test_style := test_card.get_theme_stylebox("panel") as StyleBoxTexture
        if test_style == null or not test_style.texture is GradientTexture2D:
            push_error("Gradient rarity frame missing for " + rarity_name)
            quit(1)
            return
        test_card.free()
    for i in range(rarity_colors.size()):
        for j in range(i + 1, rarity_colors.size()):
            if rarity_colors[i].is_equal_approx(rarity_colors[j]):
                push_error("Two rarity tiers share the same color")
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
