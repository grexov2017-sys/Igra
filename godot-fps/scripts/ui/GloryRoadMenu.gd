extends CanvasLayer
const ThemeHelper = preload("res://scripts/ui/ThemeHelper.gd")
var system
var panel: PanelContainer
var list: VBoxContainer
func _ready() -> void:
    system=get_node_or_null("/root/BlackTide/GloryRoadSystem")
    panel=PanelContainer.new()
    panel.anchor_left=0.18; panel.anchor_right=0.82; panel.anchor_top=0.12; panel.anchor_bottom=0.88
    var style=StyleBoxFlat.new(); style.bg_color=Color(0.025,0.055,0.085,0.92); style.set_corner_radius_all(22); style.set_border_width_all(1); style.border_color=Color(0.8,0.58,0.2,0.85)
    panel.add_theme_stylebox_override("panel",style); add_child(panel)
    var col=VBoxContainer.new(); panel.add_child(col)
    var head=HBoxContainer.new(); col.add_child(head)
    var title=Label.new(); title.text="ПУТЬ К СЛАВЕ"; head.add_child(title)
    var close=Button.new(); close.text="ЗАКРЫТЬ"; close.pressed.connect(func(): visible=false); head.add_child(close)
    list=VBoxContainer.new(); col.add_child(list)
    ThemeHelper.apply_to_screen(self)
    visible=false
func open_menu() -> void:
    visible=true
    _refresh()
func _refresh() -> void:
    for child in list.get_children(): child.queue_free()
    var cups=Label.new(); cups.text="Кубки: %d  |  Лига: %s"%[system.cups,system.league_name()]; list.add_child(cups)
    var progress=ProgressBar.new(); progress.max_value=100000; progress.value=system.cups; list.add_child(progress)
    for reward in system.REWARDS:
        var card=PanelContainer.new()
        ThemeHelper.apply_rarity_card(card,str(reward.get("rarity","rare")))
        list.add_child(card)
        var row=HBoxContainer.new(); card.add_child(row)
        var label=Label.new(); label.text="%s  (%d)"%[reward.label,reward.cups]; label.size_flags_horizontal=Control.SIZE_EXPAND_FILL; row.add_child(label)
        var button=Button.new(); button.text="ЗАБРАТЬ" if system.cups>=reward.cups and not system.claimed.has(reward.id) else ("ПОЛУЧЕНО" if system.claimed.has(reward.id) else "ЗАКРЫТО")
        button.disabled=system.cups<reward.cups or system.claimed.has(reward.id)
        button.pressed.connect(_on_claim.bind(str(reward.id)))
        row.add_child(button)

func _on_claim(reward_id: String) -> void:
    if system.claim_reward(reward_id): _refresh()
