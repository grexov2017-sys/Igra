extends CanvasLayer
class_name BlackTideBattlePassMenu
const Billing = preload("res://scripts/store/MockBillingProvider.gd")
var xp := 0
var premium := false
var claimed: Array[int] = []
var billing := Billing.new()
var tiers: Array[Dictionary] = []
func _ready() -> void:
    for level in range(1,51):
        tiers.append({"level":level,"xp":(level-1)*1000,"free":"Награда %02d" % level,"premium":"Премиум награда %02d" % level})
func add_match_xp(amount: int) -> void:
    xp = maxi(0,xp+amount)
func level() -> int:
    return mini(50,1+int(xp/1000))
func unlock_premium(sku: String = "season01_pass") -> bool:
    var result: Dictionary = billing.purchase_gold(sku)
    if bool(result.get("ok",false)):
        premium = true
        return true
    return false
func claim(level_id: int, premium_track: bool = false) -> Dictionary:
    if level_id < 1 or level_id > level() or (premium_track and not premium):
        return {"ok":false}
    var key := level_id*10+(1 if premium_track else 0)
    if claimed.has(key): return {"ok":false,"reason":"claimed"}
    claimed.append(key)
    return {"ok":true,"reward":tiers[level_id-1].premium if premium_track else tiers[level_id-1].free}
func open_menu() -> void:
    var dialog := AcceptDialog.new()
    dialog.title = "БОЕВОЙ ПРОПУСК / СЕЗОН 01"
    dialog.min_size = Vector2i(640,620)
    var column := VBoxContainer.new()
    dialog.add_child(column)
    var info := Label.new()
    info.text = "Уровень %d / 50   XP %d   %s" % [level(),xp,"PREMIUM" if premium else "FREE"]
    column.add_child(info)
    var scroll := ScrollContainer.new()
    scroll.custom_minimum_size.y = 480
    column.add_child(scroll)
    var list := VBoxContainer.new()
    scroll.add_child(list)
    for tier in tiers:
        var row := HBoxContainer.new()
        var label := Label.new()
        label.text = "%02d  |  %s  |  %s" % [tier.level,tier.free,tier.premium]
        label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
        row.add_child(label)
        var free_button := Button.new()
        free_button.text = "ЗАБРАТЬ"
        free_button.disabled = tier.level > level() or claimed.has(tier.level*10)
        free_button.pressed.connect(func(): claim(tier.level,false); info.text = "Награда получена")
        row.add_child(free_button)
        list.add_child(row)
    add_child(dialog)
    dialog.popup_centered()
