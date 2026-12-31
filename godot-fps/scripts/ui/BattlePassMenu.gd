extends CanvasLayer
class_name BlackTideBattlePassMenu
const Billing = preload("res://scripts/store/MockBillingProvider.gd")
var xp := 0
var premium := false
var claimed: Array[int] = []
var billing := Billing.new()
var store: BlackTideStore
var tiers: Array[Dictionary] = []
const SAVE_PATH := "user://black_tide_battlepass.cfg"
func _ready() -> void:
    store = get_node_or_null("/root/BlackTide/StoreSystem") as BlackTideStore
    for level in range(1,51):
        tiers.append({"level":level,"xp":(level-1)*1000,"free":"Награда %02d" % level,"premium":"Премиум награда %02d" % level})
    _load_pass()
func add_match_xp(amount: int) -> void:
    xp = maxi(0,xp+amount)
    _save_pass()
func level() -> int:
    return mini(50,1+int(xp/1000))
func unlock_premium(_sku: String = "season01_pass") -> bool:
    if _has_authenticated_cloud_session():
        return false
    const PREMIUM_PRICE_GOLD := 300
    if premium or store == null or store.gold < PREMIUM_PRICE_GOLD: return false
    store.gold -= PREMIUM_PRICE_GOLD
    store.save_local()
    premium = true
    _save_pass()
    return true
func claim(level_id: int, premium_track: bool = false) -> Dictionary:
    if _has_authenticated_cloud_session():
        return {"ok":false,"reason":"server_reward_claim_required"}
    if level_id < 1 or level_id > level() or (premium_track and not premium):
        return {"ok":false}
    var key := level_id*10+(1 if premium_track else 0)
    if claimed.has(key): return {"ok":false,"reason":"claimed"}
    claimed.append(key)
    if store:
        if premium_track:
            store.gold += level_id * 2
        else:
            store.credits += level_id * 50
        store.save_local()
    _save_pass()
    var reward_text := str(tiers[level_id-1].premium if premium_track else tiers[level_id-1].free)
    return {"ok":true,"reward":reward_text,"credits":0 if premium_track else level_id*50,"gold":level_id*2 if premium_track else 0}
func open_menu() -> void:
    var dialog := AcceptDialog.new()
    dialog.title = "БОЕВОЙ ПРОПУСК / СЕЗОН 01"
    dialog.min_size = Vector2i(640,620)
    var column := VBoxContainer.new()
    dialog.add_child(column)
    var info := Label.new()
    info.text = "Уровень %d / 50   XP %d   %s" % [level(),xp,"PREMIUM" if premium else "FREE"]
    column.add_child(info)
    var premium_button := Button.new()
    premium_button.text = "ОТКРЫТЬ PREMIUM — 300 GOLD"
    premium_button.disabled = premium
    premium_button.pressed.connect(func():
        if unlock_premium():
            info.text = "Уровень %d / 50   XP %d   PREMIUM" % [level(),xp]
            premium_button.disabled = true
        else:
            info.text = "Недостаточно GOLD (нужно 300)"
    )
    column.add_child(premium_button)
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
        free_button.pressed.connect(func():
            var result := claim(tier.level,false)
            info.text = "Получено: " + str(result.get("reward","")) if result.get("ok",false) else "Награда пока недоступна"
            free_button.disabled = true
        )
        row.add_child(free_button)
        var tier_premium_button := Button.new()
        tier_premium_button.text = "PREMIUM"
        tier_premium_button.disabled = not premium or tier.level > level() or claimed.has(tier.level*10+1)
        tier_premium_button.pressed.connect(func():
            var result := claim(tier.level,true)
            info.text = "Получено: " + str(result.get("reward","")) if result.get("ok",false) else "Нужен PREMIUM"
            tier_premium_button.disabled = true
        )
        row.add_child(tier_premium_button)
        list.add_child(row)
    add_child(dialog)
    dialog.popup_centered()


func _load_pass() -> void:
    var config := ConfigFile.new()
    if config.load(SAVE_PATH) != OK:
        return
    xp = int(config.get_value("pass", "xp", 0))
    premium = bool(config.get_value("pass", "premium", false))
    claimed.assign(config.get_value("pass", "claimed", []))

func _save_pass() -> void:
    var config := ConfigFile.new()
    config.set_value("pass", "xp", xp)
    config.set_value("pass", "premium", premium)
    config.set_value("pass", "claimed", claimed)
    config.save(SAVE_PATH)

func _has_authenticated_cloud_session() -> bool:
    var state := get_node_or_null("/root/BlackTideGameState")
    return state != null and not str(state.get("cloud_token")).is_empty()
