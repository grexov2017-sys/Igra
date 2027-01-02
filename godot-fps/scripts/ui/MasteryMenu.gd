extends CanvasLayer
class_name BlackTideMasteryMenu

const ThemeHelper = preload("res://scripts/ui/ThemeHelper.gd")
const SystemScript = preload("res://scripts/core/MasterySystem.gd")
var system: Node
var panel: PanelContainer
var list: VBoxContainer
var detail: VBoxContainer
var tab_picker: OptionButton
var selected_tab := "АТАКА"
var selected_index := 0

func _ready() -> void:
    layer = 110
    system = get_node_or_null("/root/BlackTide/MasterySystem")
    _build()
    ThemeHelper.apply_to_screen(self)
    visible = false

func open_menu() -> void:
    visible = true
    _refresh()

func _build() -> void:
    var shade := ColorRect.new()
    shade.color = Color(0.005, 0.012, 0.022, 0.82)
    shade.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    add_child(shade)
    panel = PanelContainer.new()
    panel.anchor_left = 0.06
    panel.anchor_top = 0.07
    panel.anchor_right = 0.94
    panel.anchor_bottom = 0.93
    var style := StyleBoxFlat.new()
    style.bg_color = Color(0.025, 0.055, 0.085, 0.98)
    style.border_color = Color(0.15, 0.58, 0.74, 0.95)
    style.set_border_width_all(2)
    style.set_corner_radius_all(18)
    panel.add_theme_stylebox_override("panel", style)
    add_child(panel)
    var root := VBoxContainer.new()
    root.add_theme_constant_override("separation", 10)
    panel.add_child(root)
    var header := HBoxContainer.new()
    root.add_child(header)
    var title := Label.new()
    title.text = "BLACK TIDE  /  МАСТЕРСТВО"
    title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    title.add_theme_font_size_override("font_size", 22)
    header.add_child(title)
    var close := Button.new()
    close.pressed.connect(_play_tactical_ui_audio)
    close.text = "ЗАКРЫТЬ"
    close.pressed.connect(func(): visible = false)
    header.add_child(close)
    var tab_bar := HBoxContainer.new()
    tab_bar.add_theme_constant_override("separation", 8)
    root.add_child(tab_bar)
    for tab in SystemScript.TABS.keys():
        var tab_name := str(tab)
        var tab_button := Button.new()
        tab_button.pressed.connect(_play_tactical_ui_audio)
        tab_button.name = "MasteryTab_" + tab_name
        tab_button.text = tab_name
        tab_button.add_theme_color_override("font_color", _accent_for_tab(tab_name))
        tab_button.custom_minimum_size = Vector2(150, 48)
        tab_button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
        tab_button.pressed.connect(_select_tab.bind(tab_name))
        tab_bar.add_child(tab_button)
    var columns := HBoxContainer.new()
    columns.size_flags_vertical = Control.SIZE_EXPAND_FILL
    root.add_child(columns)
    var left := PanelContainer.new()
    left.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    left.size_flags_stretch_ratio = 1.15
    columns.add_child(left)
    var scroll := ScrollContainer.new()
    scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
    left.add_child(scroll)
    list = VBoxContainer.new()
    list.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    scroll.add_child(list)
    var right := PanelContainer.new()
    right.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    right.size_flags_stretch_ratio = 1.0
    columns.add_child(right)
    detail = VBoxContainer.new()
    detail.add_theme_constant_override("separation", 12)
    right.add_child(detail)

func _refresh() -> void:
    if not is_instance_valid(list) or system == null:
        return
    for child in list.get_children():
        child.queue_free()
    for child in detail.get_children():
        child.queue_free()
    var points := Label.new()
    points.text = "ОЧКИ МАСТЕРСТВА  •  %d" % int(system.points)
    points.add_theme_font_size_override("font_size", 19)
    list.add_child(points)
    var perks: Array = SystemScript.TABS.get(selected_tab, [])
    selected_index = clampi(selected_index, 0, maxi(0, perks.size() - 1))
    for i in range(perks.size()):
        var perk: Array = perks[i]
        var key := str(perk[0])
        var level := int(system.get_level(key))
        var row := HBoxContainer.new()
        list.add_child(row)
        var select := Button.new()
        select.pressed.connect(_play_tactical_ui_audio)
        select.text = "%s   %s" % [str(perk[1]), "★".repeat(level) + "☆".repeat(5 - level)]
        select.add_theme_color_override("font_color", _accent_for_tab(selected_tab))
        select.size_flags_horizontal = Control.SIZE_EXPAND_FILL
        select.alignment = HORIZONTAL_ALIGNMENT_LEFT
        select.add_theme_font_size_override("font_size", 15)
        select.pressed.connect(_select_perk.bind(i))
        row.add_child(select)
        var state := Label.new()
        state.text = "MAX" if level >= 5 else ("⬆ %d ОЧКОВ" % (level + 1) if int(system.points) >= level + 1 else "ЦЕНА %d" % (level + 1))
        state.add_theme_color_override("font_color", Color(0.35, 0.9, 0.55) if level >= 5 else _accent_for_tab(selected_tab))
        row.add_child(state)
    _refresh_detail(perks)

func _refresh_detail(perks: Array) -> void:
    if perks.is_empty():
        return
    var perk: Array = perks[selected_index]
    var key := str(perk[0])
    var level := int(system.get_level(key))
    var amount := float(perk[2])
    var detail_title := Label.new()
    detail_title.text = str(perk[1])
    detail_title.add_theme_font_size_override("font_size", 22)
    detail.add_child(detail_title)
    var stars := Label.new()
    stars.text = "УРОВЕНЬ  %s" % ("★".repeat(level) + "☆".repeat(5 - level))
    stars.add_theme_font_size_override("font_size", 19)
    detail.add_child(stars)
    var current_value := amount * float(level)
    var next_value := amount * float(mini(5, level + 1))
    var unit := " ед." if key in ["max_hp", "max_armor"] else "%"
    var multiplier := 100.0 if unit == "%" else 1.0
    detail.add_child(_detail_label("ТЕКУЩИЙ БОНУС  •  %s%.1f%s" % ["+" if current_value > 0 else "", current_value * multiplier, unit]))
    detail.add_child(_detail_label("СЛЕДУЮЩИЙ УРОВЕНЬ  •  %s%.1f%s" % ["+" if next_value > 0 else "", next_value * multiplier, unit]))
    var progress := ProgressBar.new()
    progress.max_value = maxf(0.01, amount * 5.0 * multiplier)
    progress.value = current_value * multiplier
    progress.custom_minimum_size.y = 18
    detail.add_child(progress)
    detail.add_child(_detail_label("ПРОГРЕСС БОНУСА  •  %.1f%% / %.1f%%" % [current_value * multiplier, amount * 5.0 * multiplier]))
    detail.add_child(_detail_label("Цена улучшения: %d очк. мастерства" % (level + 1)))
    var description := Label.new()
    description.text = "Каждый уровень увеличивает параметр на %.2f. Максимум — 5 уровней. Улучшение сохраняется локально." % amount
    description.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
    detail.add_child(description)
    var upgrade := Button.new()
    upgrade.pressed.connect(_play_tactical_ui_audio)
    upgrade.text = "★ МАКС. РАНГ" if level >= 5 else "УЛУЧШИТЬ"
    upgrade.custom_minimum_size.y = 58
    upgrade.disabled = level >= 5 or int(system.points) < level + 1
    upgrade.pressed.connect(func():
        if system.upgrade(selected_tab, selected_index):
            _refresh()
    )
    detail.add_child(upgrade)
    if level >= 5:
        var max_label := Label.new()
        max_label.text = "НАВЫК ДОСТИГ МАКСИМАЛЬНОГО УРОВНЯ"
        detail.add_child(max_label)

func _accent_for_tab(tab_name: String) -> Color:
    match tab_name:
        "АТАКА":
            return Color(1.0, 0.28, 0.24)
        "УСИЛЕНИЕ":
            return Color(0.28, 0.62, 1.0)
        "ЗДОРОВЬЕ":
            return Color(0.28, 0.88, 0.48)
        "МЕТКОСТЬ":
            return Color(0.72, 0.42, 1.0)
        "ЗАЩИТА":
            return Color(1.0, 0.68, 0.22)
        _:
            return Color(0.8, 0.9, 1.0)

func _detail_label(value: String) -> Label:
    var label := Label.new()
    label.text = value
    label.add_theme_font_size_override("font_size", 17)
    return label


func _select_tab(tab_name: String) -> void:
    if not SystemScript.TABS.has(tab_name):
        return
    selected_tab = tab_name
    selected_index = 0
    _refresh()

func _select_perk(index: int) -> void:
    selected_index = index
    _refresh()

func _play_tactical_ui_audio() -> void:
    var audio := get_node_or_null("/root/BlackTide/AudioManager")
    if is_instance_valid(audio):
        audio.call("play_ui_tone", 560.0, 0.08)
