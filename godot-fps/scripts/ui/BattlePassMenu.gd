extends CanvasLayer
class_name BlackTideBattlePassMenu
const Billing = preload("res://scripts/store/MockBillingProvider.gd")
var xp := 0
var premium := false
var claimed: Array[int] = []
var billing := Billing.new()
var store: BlackTideStore
var tiers: Array[Dictionary] = []
var challenges: Array[Dictionary] = []
var active_dialog: AcceptDialog
const SAVE_PATH := "user://black_tide_battlepass.cfg"
func _ready() -> void:
    store = get_node_or_null("/root/BlackTide/StoreSystem") as BlackTideStore
    for level in range(1,51):
        tiers.append({"level":level,"xp":(level-1)*1000,"free":"Награда %02d" % level,"premium":"Премиум награда %02d" % level})
    _load_pass()
    if _has_authenticated_cloud_session():
        call_deferred("_sync_cloud_pass")
func add_match_xp(amount: int) -> void:
    if _has_authenticated_cloud_session():
        return
    xp = maxi(0,xp+amount)
    _save_pass()
func level() -> int:
    return mini(50,1+int(xp/1000))
func unlock_premium(_sku: String = "season01_pass") -> bool:
    if _has_authenticated_cloud_session():
        var manager := _match_manager()
        if manager == null:
            return false
        var response: Variant = await manager.call("_rpc","bt_battle_pass_unlock_premium",{})
        if not (response is Dictionary) or not bool(response.get("ok",false)):
            return false
        premium = true
        _apply_cloud_wallet(response.get("wallet",{}))
        _save_pass()
        return true
    const PREMIUM_PRICE_GOLD := 300
    if premium or store == null or store.gold < PREMIUM_PRICE_GOLD: return false
    store.gold -= PREMIUM_PRICE_GOLD
    store.save_local()
    premium = true
    _save_pass()
    return true

func claim(level_id: int, premium_track: bool = false) -> Dictionary:
    if _has_authenticated_cloud_session():
        var manager := _match_manager()
        if manager == null:
            return {"ok":false,"reason":"cloud_match_manager_unavailable"}
        var response: Variant = await manager.call("_rpc","bt_battle_pass_claim_reward",{
            "p_level":level_id,
            "p_track":"premium" if premium_track else "free"
        })
        if not (response is Dictionary) or not bool(response.get("ok",false)):
            return {"ok":false,"reason":"server_reward_claim_failed"}
        var key := level_id*10+(1 if premium_track else 0)
        if not claimed.has(key):
            claimed.append(key)
        _apply_cloud_wallet(response.get("wallet",{}))
        _save_pass()
        var reward_text := str(tiers[level_id-1].premium if premium_track else tiers[level_id-1].free)
        return {"ok":true,"reward":reward_text,"credits":int(response.get("credits",0)),"gold":int(response.get("gold",0))}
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
    if is_instance_valid(active_dialog):
        active_dialog.queue_free()
    var dialog := AcceptDialog.new()
    active_dialog = dialog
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
    premium_button.pressed.connect(_on_unlock_premium_pressed.bind(info,premium_button))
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
        free_button.pressed.connect(_on_claim_pressed.bind(int(tier.level),false,info,free_button))
        row.add_child(free_button)
        var tier_premium_button := Button.new()
        tier_premium_button.text = "PREMIUM"
        tier_premium_button.disabled = not premium or tier.level > level() or claimed.has(tier.level*10+1)
        tier_premium_button.pressed.connect(_on_claim_pressed.bind(int(tier.level),true,info,tier_premium_button))
        row.add_child(tier_premium_button)
        list.add_child(row)
    if _has_authenticated_cloud_session():
        var challenge_title := Label.new()
        challenge_title.text = "ЕЖЕДНЕВНЫЕ И ЕЖЕНЕДЕЛЬНЫЕ ЗАДАНИЯ"
        challenge_title.add_theme_font_size_override("font_size", 20)
        list.add_child(challenge_title)
        for challenge in challenges:
            var challenge_row := HBoxContainer.new()
            var cadence := "ЕЖЕДНЕВНОЕ" if str(challenge.get("cadence", "")) == "daily" else "ЕЖЕНЕДЕЛЬНОЕ"
            var progress_value := int(challenge.get("progress", 0))
            var target_value := int(challenge.get("target", 0))
            var challenge_label := Label.new()
            challenge_label.text = "%s · %s  %d/%d  |  +%d CREDITS  +%d EVENT" % [
                cadence, str(challenge.get("id", "")), progress_value, target_value,
                int(challenge.get("credits", 0)), int(challenge.get("event_tokens", 0))]
            challenge_label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
            challenge_row.add_child(challenge_label)
            var challenge_button := Button.new()
            challenge_button.text = "ПОЛУЧИТЬ"
            challenge_button.disabled = bool(challenge.get("claimed", false)) or progress_value < target_value or target_value <= 0
            challenge_button.pressed.connect(_on_claim_challenge_pressed.bind(
                str(challenge.get("id", "")), str(challenge.get("period_key", "")), info, challenge_button))
            challenge_row.add_child(challenge_button)
            list.add_child(challenge_row)
    add_child(dialog)
    dialog.popup_centered()



func close_menu() -> void:
    if is_instance_valid(active_dialog):
        active_dialog.hide()
        active_dialog.queue_free()
        active_dialog = null

func _on_unlock_premium_pressed(info: Label, premium_button: Button) -> void:
    if await unlock_premium():
        info.text = "Уровень %d / 50   XP %d   PREMIUM" % [level(),xp]
        premium_button.disabled = true
    else:
        info.text = "Недостаточно GOLD (нужно 300)"

func _on_claim_pressed(level_id: int, premium_track: bool, info: Label, reward_button: Button) -> void:
    var result: Dictionary = await claim(level_id,premium_track)
    info.text = "Получено: " + str(result.get("reward","")) if result.get("ok",false) else "Награда пока недоступна"
    reward_button.disabled = bool(result.get("ok",false))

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


func _match_manager() -> Node:
    return get_tree().root.find_child("MultiplayerMatchManager",true,false)

func _sync_cloud_pass() -> void:
    var manager := _match_manager()
    if manager == null:
        return
    var response: Variant = await manager.call("_rpc","bt_battle_pass_snapshot",{})
    if not (response is Dictionary) or not bool(response.get("ok",false)) or not bool(response.get("active",false)):
        return
    xp = int(response.get("xp",0))
    premium = bool(response.get("premium",false))
    claimed.clear()
    for value in response.get("claimed_free",[]):
        claimed.append(int(value)*10)
    for value in response.get("claimed_premium",[]):
        claimed.append(int(value)*10+1)
    challenges.clear()
    var server_challenges: Variant = response.get("challenges", [])
    if server_challenges is Array:
        for entry in server_challenges:
            if entry is Dictionary:
                challenges.append(entry.duplicate(true))
    _save_pass()

func _on_claim_challenge_pressed(challenge_id: String, period_key: String, info: Label, reward_button: Button) -> void:
    var manager := _match_manager()
    if manager == null or challenge_id.is_empty() or period_key.is_empty():
        info.text = "Задание недоступно: нет соединения с сервером"
        return
    reward_button.disabled = true
    var response: Variant = await manager.call("_rpc", "bt_battle_pass_claim_task", {
        "p_challenge_id": challenge_id,
        "p_period_key": period_key
    })
    if response is Dictionary and bool(response.get("ok", false)):
        _apply_cloud_wallet(response.get("wallet", {}))
        info.text = "Задание выполнено: +" + str(response.get("credits", 0)) + " CREDITS"
        await _sync_cloud_pass()
    else:
        reward_button.disabled = false
        info.text = "Награда не получена: проверьте прогресс задания"

func _apply_cloud_wallet(wallet: Variant) -> void:
    if not (wallet is Dictionary) or wallet.is_empty():
        return
    var state := get_node_or_null("/root/BlackTideGameState")
    if state != null and state.has_method("apply_authoritative_wallet"):
        state.call("apply_authoritative_wallet",{"ok":true,"credits":int(wallet.get("credits",0)),"gold":int(wallet.get("gold",0))})
    if store != null:
        store.call("_pull_authoritative_wallet")
        store.save_local()

func _has_authenticated_cloud_session() -> bool:
    var state := get_node_or_null("/root/BlackTideGameState")
    return state != null and not str(state.get("cloud_token")).is_empty()
