extends CanvasLayer
class_name BlackTideMasteryMenu
const SystemScript = preload("res://scripts/core/MasterySystem.gd")
var system: Node
var content: VBoxContainer
var points_label: Label
var active_tab := "АТАКА"
func _ready() -> void:
    layer = 130
    system = get_node_or_null("/root/BlackTide/MasterySystem")
    if system == null:
        system = SystemScript.new()
        add_child(system)
    _build()
    visible = false
func open_menu() -> void:
    visible = true
    _refresh()
func close_menu() -> void:
    visible = false
func _build() -> void:
    var shade := ColorRect.new()
    shade.color = Color(0.01,0.025,0.045,0.88)
    shade.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    add_child(shade)
    var panel := PanelContainer.new()
    panel.anchor_left=0.04
    panel.anchor_top=0.04
    panel.anchor_right=0.96
    panel.anchor_bottom=0.96
    add_child(panel)
    var skin := StyleBoxFlat.new()
    skin.bg_color=Color(0.035,0.065,0.095,0.96)
    skin.set_corner_radius_all(20)
    skin.border_color=Color(0.15,0.48,0.61,0.95)
    skin.set_border_width_all(2)
    panel.add_theme_stylebox_override("panel",skin)
    var root := VBoxContainer.new()
    panel.add_child(root)
    var header := HBoxContainer.new()
    root.add_child(header)
    var title := Label.new()
    title.text="BLACK TIDE / МАСТЕРСТВО"
    title.size_flags_horizontal=Control.SIZE_EXPAND_FILL
    header.add_child(title)
    points_label=Label.new()
    header.add_child(points_label)
    var close := Button.new()
    close.text="✕"
    close.pressed.connect(close_menu)
    header.add_child(close)
    var tabs := HBoxContainer.new()
    root.add_child(tabs)
    for tab in ["АТАКА","УСИЛЕНИЕ","ЗДОРОВЬЕ","МЕТКОСТЬ","ЗАЩИТА"]:
        var b := Button.new()
        b.text=tab
        b.size_flags_horizontal=Control.SIZE_EXPAND_FILL
        b.pressed.connect(func(): active_tab=tab; _refresh())
        tabs.add_child(b)
    var scroll := ScrollContainer.new()
    scroll.size_flags_vertical=Control.SIZE_EXPAND_FILL
    root.add_child(scroll)
    content=VBoxContainer.new()
    content.size_flags_horizontal=Control.SIZE_EXPAND_FILL
    scroll.add_child(content)
func _refresh() -> void:
    points_label.text="ОЧКИ МАСТЕРСТВА: %d"%int(system.points)
    for child in content.get_children(): child.queue_free()
    for perk in system.get_perks(active_tab):
        var card := PanelContainer.new()
        var style := StyleBoxFlat.new()
        style.bg_color=Color(0.07,0.12,0.17,0.88)
        style.border_color=Color(0.18,0.42,0.55,0.8)
        style.set_border_width_all(1)
        style.set_corner_radius_all(14)
        card.add_theme_stylebox_override("panel",style)
        var row := HBoxContainer.new()
        card.add_child(row)
        var info := VBoxContainer.new()
        info.size_flags_horizontal=Control.SIZE_EXPAND_FILL
        row.add_child(info)
        var name_label := Label.new()
        name_label.text=str(perk.name)+"  "+("★".repeat(int(perk.level))+"☆".repeat(5-int(perk.level)))
        info.add_child(name_label)
        var desc := Label.new()
        desc.text=str(perk.desc)
        desc.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
        info.add_child(desc)
        var button := Button.new()
        button.text="ПРОКАЧАТЬ (%d)"%(int(perk.level)+1)
        button.disabled=int(perk.level)>=5 or int(system.points)<int(perk.level)+1
        button.pressed.connect(func(): _upgrade(str(perk.id)))
        row.add_child(button)
        content.add_child(card)
func _upgrade(perk_id: String) -> void:
    if system.upgrade(perk_id): _refresh()
