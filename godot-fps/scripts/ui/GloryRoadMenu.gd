extends CanvasLayer
class_name BlackTideGloryRoadMenu
const SystemScript=preload("res://scripts/core/GloryRoadSystem.gd")
var system: Node
var content: HBoxContainer
var summary: Label
func _ready() -> void:
    layer=131
    system=get_node_or_null("/root/BlackTide/GloryRoadSystem")
    if system==null:
        system=SystemScript.new()
        add_child(system)
    _build()
    visible=false
func open_menu() -> void:
    visible=true
    _refresh()
func close_menu() -> void: visible=false
func _build() -> void:
    var shade:=ColorRect.new()
    shade.color=Color(0.01,0.025,0.045,0.88)
    shade.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    add_child(shade)
    var panel:=PanelContainer.new()
    panel.anchor_left=0.035
    panel.anchor_top=0.1
    panel.anchor_right=0.965
    panel.anchor_bottom=0.9
    add_child(panel)
    var skin:=StyleBoxFlat.new()
    skin.bg_color=Color(0.035,0.065,0.095,0.96)
    skin.set_corner_radius_all(20)
    skin.border_color=Color(0.15,0.48,0.61,0.95)
    skin.set_border_width_all(2)
    panel.add_theme_stylebox_override("panel",skin)
    var root:=VBoxContainer.new()
    panel.add_child(root)
    var header:=HBoxContainer.new()
    root.add_child(header)
    var title:=Label.new()
    title.text="BLACK TIDE / ПУТЬ К СЛАВЕ"
    title.size_flags_horizontal=Control.SIZE_EXPAND_FILL
    header.add_child(title)
    var close:=Button.new()
    close.text="✕"
    close.pressed.connect(close_menu)
    header.add_child(close)
    summary=Label.new()
    root.add_child(summary)
    var scroll:=ScrollContainer.new()
    scroll.horizontal_scroll_mode=ScrollContainer.SCROLL_MODE_AUTO
    scroll.vertical_scroll_mode=ScrollContainer.SCROLL_MODE_DISABLED
    scroll.size_flags_vertical=Control.SIZE_EXPAND_FILL
    root.add_child(scroll)
    content=HBoxContainer.new()
    content.size_flags_horizontal=Control.SIZE_EXPAND_FILL
    content.add_theme_constant_override("separation",12)
    scroll.add_child(content)
func _refresh() -> void:
    summary.text="🏆 %d кубков · %s лига · +%d%% кредитов / +%d%% XP"%[int(system.cups),system.league_name(),system.credit_bonus(),system.xp_bonus()]
    for child in content.get_children(): child.queue_free()
    for reward in system.get_rewards():
        var card:=PanelContainer.new()
        card.custom_minimum_size=Vector2(210,210)
        var skin:=StyleBoxFlat.new()
        skin.bg_color=Color(0.07,0.12,0.17,0.9)
        skin.border_color=Color(0.18,0.42,0.55,0.8)
        skin.set_border_width_all(1)
        skin.set_corner_radius_all(14)
        card.add_theme_stylebox_override("panel",skin)
        var col:=VBoxContainer.new()
        card.add_child(col)
        var name_label:=Label.new()
        name_label.text=str(reward.name)
        name_label.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
        col.add_child(name_label)
        var req:=Label.new()
        req.text="%d кубков"%int(reward.cups)
        col.add_child(req)
        var button:=Button.new()
        button.text="ЗАБРАТЬ" if bool(reward.unlocked) and not bool(reward.claimed) else ("ПОЛУЧЕНО" if bool(reward.claimed) else "ЗАКРЫТО")
        button.disabled=not bool(reward.unlocked) or bool(reward.claimed)
        button.pressed.connect(func(): _claim(str(reward.id)))
        col.add_child(button)
        content.add_child(card)
func _claim(reward_id: String) -> void:
    if not system.claim(reward_id): return
    var reward: Dictionary={}
    for item in system.get_rewards():
        if str(item.id)==reward_id: reward=item; break
    if str(reward.get("kind",""))=="mastery":
        var mastery:=get_node_or_null("/root/BlackTide/MasterySystem")
        if mastery: mastery.add_points(int(reward.amount))
    else:
        var progression:=get_node_or_null("/root/BlackTide/ProgressionSystem")
        if progression:
            if str(reward.get("kind",""))=="gold": progression.add_currency("gold",int(reward.amount))
            elif str(reward.get("kind",""))=="case_keys": progression.add_currency("case_keys",int(reward.amount))
            else: progression.add_currency("event_tokens",int(reward.amount))
    _refresh()
