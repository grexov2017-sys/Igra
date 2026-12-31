extends CanvasLayer
class_name BlackTideItemUpgradeMenu

const ThemeHelper = preload("res://scripts/ui/ThemeHelper.gd")
const WeaponCatalog = preload("res://scripts/weapons/WeaponCatalog.gd")
const GearCatalog = preload("res://scripts/equipment/GearCatalog.gd")
const ArmorCatalog = preload("res://scripts/equipment/ArmorCatalog.gd")
const GrenadeArsenal = preload("res://scripts/weapons/GrenadeArsenal.gd")
const OutfitCatalog = preload("res://scripts/equipment/OutfitCatalog.gd")
const Progression = preload("res://scripts/equipment/ItemProgression.gd")
const StreakSystem = preload("res://scripts/core/KillstreakSystem.gd")

var manager: Node
var store: Node
var category_picker: OptionButton
var rows: VBoxContainer
var balance_label: Label
var categories := ["Оружие","Маски","Перчатки","Бронежилеты","Костюмы","Гранаты","Боевые серии"]
var item_data: Dictionary = {}

func _ready() -> void:
    layer = 120
    manager = get_node_or_null("/root/BlackTide/ItemUpgradeManager")
    store = get_node_or_null("/root/BlackTide/StoreSystem")
    _build_data()
    _build_ui()
    _refresh()
    ThemeHelper.apply_to_screen(self)

func _build_data() -> void:
    item_data["Оружие"] = []
    for item in WeaponCatalog.all():
        item_data["Оружие"].append({"id":str(item.id),"name":str(item.name),"category":"weapon","rarity":str(item.get("rarity","Обычное"))})
    item_data["Маски"] = []
    for item in GearCatalog.masks():
        item_data["Маски"].append({"id":str(item.id),"name":str(item.name),"category":"mask","rarity":str(item.get("rarity","Редкое"))})
    item_data["Перчатки"] = []
    for item in GearCatalog.gloves():
        item_data["Перчатки"].append({"id":str(item.id),"name":str(item.name),"category":"glove","rarity":str(item.get("rarity","Обычное"))})
    item_data["Бронежилеты"] = []
    for item in ArmorCatalog.all():
        item_data["Бронежилеты"].append({"id":str(item.id),"name":str(item.name),"category":"vest","rarity":str(item.get("rarity","Эпическое"))})
    item_data["Костюмы"] = []
    for item in OutfitCatalog.all():
        item_data["Костюмы"].append({"id":str(item.id),"name":str(item.name),"category":"outfit","rarity":["Обычное","Редкое","Эпическое","Легендарное"][posmod(str(item.id).hash(),4)]})
    item_data["Гранаты"] = []
    for grenade_name in GrenadeArsenal.TYPES:
        var grenade_id := "grenade_" + str(grenade_name).to_lower().replace(" ","_").replace("-","_")
        item_data["Гранаты"].append({"id":grenade_id,"name":str(grenade_name),"category":"grenade","rarity":["Редкое","Эпическое","Легендарное"][posmod(grenade_id.hash(),3)]})
    item_data["Боевые серии"] = []
    for item in StreakSystem.DEFINITIONS:
        item_data["Боевые серии"].append({"id":str(item.id),"name":str(item.name),"category":"killstreak","rarity":["Редкое","Эпическое","Легендарное","Мифическое"][posmod(str(item.id).hash(),4)]})

func _build_ui() -> void:
    var shade := ColorRect.new()
    shade.color = Color(0.005,0.012,0.02,0.88)
    shade.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    add_child(shade)
    var panel := PanelContainer.new()
    panel.anchor_left = 0.06
    panel.anchor_top = 0.05
    panel.anchor_right = 0.94
    panel.anchor_bottom = 0.95
    add_child(panel)
    var column := VBoxContainer.new()
    column.add_theme_constant_override("separation",10)
    panel.add_child(column)
    var header := HBoxContainer.new()
    column.add_child(header)
    var title := Label.new()
    title.text = "МАСТЕРСКАЯ УЛУЧШЕНИЙ  •  7 УРОВНЕЙ"
    title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    title.add_theme_font_size_override("font_size",22)
    header.add_child(title)
    balance_label = Label.new()
    header.add_child(balance_label)
    var close := Button.new()
    close.text = "ЗАКРЫТЬ"
    close.pressed.connect(queue_free)
    header.add_child(close)
    var description := Label.new()
    description.text = "Каждый предмет имеет собственный профиль, сильную сторону и компромисс. Эффекты срабатывают с ограниченным шансом."
    description.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
    column.add_child(description)
    category_picker = OptionButton.new()
    for category in categories:
        category_picker.add_item(category)
    category_picker.select(0)
    category_picker.item_selected.connect(func(_index: int): _refresh())
    column.add_child(category_picker)
    var scroll := ScrollContainer.new()
    scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
    column.add_child(scroll)
    rows = VBoxContainer.new()
    rows.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    rows.add_theme_constant_override("separation",7)
    scroll.add_child(rows)

func _refresh() -> void:
    if not is_instance_valid(rows):
        return
    for child in rows.get_children():
        child.queue_free()
    var category_name: String = categories[category_picker.selected]
    balance_label.text = "КРЕДИТЫ: %d" % int(store.get("credits")) if is_instance_valid(store) else "КРЕДИТЫ: —"
    for item in item_data.get(category_name,[]):
        var item_id := str(item.id)
        var kind := str(item.category)
        var preview: Dictionary = manager.call("get_upgrade_preview",item_id,kind) if is_instance_valid(manager) else {"current":Progression.profile(item_id,kind,1),"next":Progression.profile(item_id,kind,1),"maxed":false}
        var profile: Dictionary = preview.get("current",{})
        var next_profile: Dictionary = preview.get("next",{})
        var stats: Dictionary = profile.get("stats",{})
        var effect: Dictionary = profile.get("effect",{})
        var cost := Progression.upgrade_cost(int(profile.get("level",1)))
        var card := PanelContainer.new()
        ThemeHelper.apply_rarity_card(card, str(item.get("rarity", "common")))
        rows.add_child(card)
        var line := VBoxContainer.new()
        line.add_theme_constant_override("separation",3)
        card.add_child(line)
        var top := HBoxContainer.new()
        line.add_child(top)
        var name_label := Label.new()
        name_label.text = "%s  •  %s" % [str(item.name),Progression.level_label(int(profile.get("level",1)))]
        name_label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
        name_label.add_theme_font_size_override("font_size",15)
        top.add_child(name_label)
        var upgrade := Button.new()
        upgrade.text = "МАКС." if bool(preview.get("maxed",false)) else "УЛУЧШИТЬ  •  %d кр." % cost
        upgrade.disabled = bool(preview.get("maxed",false)) or not is_instance_valid(manager)
        upgrade.pressed.connect(func(): _upgrade(item_id,kind))
        top.add_child(upgrade)
        var positive := "Точность +%.1f%% • Урон +%.1f%% • Защита +%.1f%% • HP +%.1f%% • Реген %.2f HP/с • Первое ранение +%.1f%% • Перезарядка +%.1f%% • Мобильность +%.1f%%" % [float(stats.get("accuracy_pct",0.0)),float(stats.get("damage_pct",0.0)),float(stats.get("defense_pct",0.0)),float(stats.get("max_hp_pct",0.0)),float(stats.get("regen_hp_per_sec",0.0)),float(stats.get("first_wound_restore_pct",0.0)),float(stats.get("reload_pct",0.0)),float(stats.get("mobility_pct",0.0))]
        var negative := "Компромисс: точность -%.1f%%  •  защита -%.1f%%  •  мобильность -%.1f%%" % [float(stats.get("tradeoff_accuracy_pct",0.0)),float(stats.get("tradeoff_defense_pct",0.0)),float(stats.get("tradeoff_mobility_pct",0.0))]
        var effect_line := "Эффект: %s • %.1f сек • до %.0f HP • шанс %.0f%%" % [str(effect.get("name","—")),float(effect.get("duration_sec",0.0)),float(effect.get("damage_total",0.0)),float(effect.get("trigger_chance_pct",0.0))]
        var stats_label := Label.new()
        stats_label.text = positive + "\n" + negative + "\n" + effect_line
        stats_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
        line.add_child(stats_label)

func _upgrade(item_id: String, kind: String) -> void:
    if not is_instance_valid(manager):
        return
    var result: Dictionary = manager.call("upgrade",item_id,kind)
    if not bool(result.get("ok",false)):
        var reason := "Недостаточно кредитов" if str(result.get("reason","")) == "insufficient_credits" else "Уже достигнут максимум"
        push_warning(reason)
    _refresh()
