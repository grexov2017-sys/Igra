extends CanvasLayer
const SystemScript=preload("res://scripts/core/MasterySystem.gd")
var system: Node
var panel: PanelContainer
var body: VBoxContainer
func _ready() -> void:
    system=get_node_or_null("/root/BlackTide/MasterySystem")
    _build()
    visible=false
func open_menu() -> void:
    visible=true
    _refresh()
func _build() -> void:
    panel=PanelContainer.new()
    panel.anchor_left=0.15; panel.anchor_right=0.85; panel.anchor_top=0.10; panel.anchor_bottom=0.90
    var style=StyleBoxFlat.new()
    style.bg_color=Color(0.025,0.055,0.085,0.91)
    style.set_corner_radius_all(22)
    style.set_border_width_all(1)
    style.border_color=Color(0.2,0.65,0.8,0.8)
    panel.add_theme_stylebox_override("panel",style)
    add_child(panel)
    var col=VBoxContainer.new()
    panel.add_child(col)
    var top=HBoxContainer.new()
    col.add_child(top)
    var title=Label.new(); title.text="МАСТЕРСТВО"; top.add_child(title)
    var close=Button.new(); close.text="ЗАКРЫТЬ"; close.pressed.connect(func(): visible=false); top.add_child(close)
    body=VBoxContainer.new(); col.add_child(body)
func _refresh() -> void:
    if not is_instance_valid(body) or not system: return
    for child in body.get_children(): child.queue_free()
    var points=Label.new(); points.text="Очки мастерства: %d"%system.points; body.add_child(points)
    for tab in system.TABS:
        var section=VBoxContainer.new(); body.add_child(section)
        var head=Label.new(); head.text=tab; section.add_child(head)
        for i in range(system.TABS[tab].size()):
            var perk=system.TABS[tab][i]
            var key=str(perk[0]); var level=system.get_level(key)
            var line=HBoxContainer.new(); section.add_child(line)
            var label=Label.new(); label.text="%s  %s"%[str(perk[1]),"★".repeat(level)+"☆".repeat(5-level)]; label.size_flags_horizontal=Control.SIZE_EXPAND_FILL; line.add_child(label)
            var buy=Button.new(); buy.text="УЛУЧШИТЬ"; buy.disabled=level>=5; buy.pressed.connect(_on_upgrade.bind(tab,i)); line.add_child(buy)

func _on_upgrade(tab: String,index: int) -> void:
    if system.upgrade(tab,index): _refresh()
