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
var active_dialog: Control
const SAVE_PATH := "user://black_tide_battlepass.cfg"
func _ready() -> void:
    store = get_node_or_null("/root/BlackTide/StoreSystem") as BlackTideStore
    for level in range(1,51):
        var free_reward := "Чертёж сезона 01" if level == 35 else "Награда %02d" % level
        tiers.append({"level":level,"xp":(level-1)*1000,"free":free_reward,"premium":"Премиум награда %02d" % level})
    _load_pass()
    if _has_authenticated_cloud_session():
        call_deferred("_sync_cloud_pass")
func _mirror_blueprint_to_local_inventory() -> void:
    var state := get_node_or_null("/root/BlackTideGameState")
    if not is_instance_valid(state):
        return
    var blueprints: Array = state.inventory.get("blueprints", [])
    blueprints.append({"id":"bt_blueprint_season01","quantity":1})
    state.inventory["blueprints"] = blueprints
    state.save_profile()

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
        if level_id == 35 and not premium_track:
            _mirror_blueprint_to_local_inventory()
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
    if level_id == 35 and not premium_track:
        _mirror_blueprint_to_local_inventory()
    _save_pass()
    var reward_text := str(tiers[level_id-1].premium if premium_track else tiers[level_id-1].free)
    return {"ok":true,"reward":reward_text,"credits":0 if premium_track else level_id*50,"gold":level_id*2 if premium_track else 0}
func open_menu() -> void:
    if is_instance_valid(active_dialog):
        active_dialog.queue_free()
    var screen := Control.new()
    active_dialog = screen
    screen.name = "BattlePassExclusiveScreen"
    screen.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    screen.z_index = 100
    add_child(screen)
    var backdrop := ColorRect.new()
    backdrop.color = Color(0.012, 0.025, 0.04, 0.98)
    backdrop.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    screen.add_child(backdrop)
    var root := VBoxContainer.new()
    root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    root.add_theme_constant_override("separation", 14)
    root.add_theme_constant_override("margin_left", 34)
    root.add_theme_constant_override("margin_right", 34)
    root.add_theme_constant_override("margin_top", 24)
    root.add_theme_constant_override("margin_bottom", 24)
    screen.add_child(root)
    var header := HBoxContainer.new()
    root.add_child(header)
    var title := Label.new()
    title.text = "BLACK TIDE  /  БОЕВОЙ ПРОПУСК  /  ЗИМНИЙ ШТУРМ • ЛЕДЯНОЙ ШТУРМ"
    title.add_theme_font_size_override("font_size", 26)
    title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    header.add_child(title)
    var back := Button.new()
    back.text = "← НАЗАД"
    back.custom_minimum_size = Vector2(160, 54)
    back.pressed.connect(close_menu)
    header.add_child(back)
    var info := Label.new()
    info.text = "УРОВЕНЬ %d / 50     XP %d     %s" % [level(), xp, "PREMIUM" if premium else "FREE"]
    info.add_theme_font_size_override("font_size", 18)
    root.add_child(info)
    var progress := ProgressBar.new()
    progress.max_value = 50000
    progress.value = xp
    progress.custom_minimum_size.y = 18
    root.add_child(progress)
    var premium_button := Button.new()
    premium_button.text = "ОТКРЫТЬ PREMIUM — 300 GOLD"
    premium_button.disabled = premium
    premium_button.pressed.connect(_on_unlock_premium_pressed.bind(info, premium_button))
    root.add_child(premium_button)
    var scroll := ScrollContainer.new()
    scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
    root.add_child(scroll)
    var grid := GridContainer.new()
    grid.columns = 5
    grid.add_theme_constant_override("h_separation", 12)
    grid.add_theme_constant_override("v_separation", 12)
    grid.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    scroll.add_child(grid)
    for tier in tiers:
        var card := PanelContainer.new()
        card.custom_minimum_size = Vector2(210, 154)
        var card_body := VBoxContainer.new()
        card.add_child(card_body)
        var tier_title := Label.new()
        tier_title.text = "УРОВЕНЬ %02d" % int(tier.get("level", 0))
        tier_title.add_theme_font_size_override("font_size", 17)
        card_body.add_child(tier_title)
        var free_reward := Label.new()
        free_reward.text = str(tier.get("free", "Награда"))
        free_reward.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
        card_body.add_child(free_reward)
        var free_button := Button.new()
        free_button.text = "ЗАБРАТЬ"
        free_button.disabled = int(tier.get("level", 0)) > level() or claimed.has(int(tier.get("level", 0)) * 10)
        free_button.pressed.connect(_on_claim_pressed.bind(int(tier.get("level", 0)), false, info, free_button))
        card_body.add_child(free_button)
        var premium_reward := Label.new()
        premium_reward.text = str(tier.get("premium", "Премиум награда"))
        premium_reward.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
        card_body.add_child(premium_reward)
        var premium_claim := Button.new()
        premium_claim.text = "PREMIUM"
        premium_claim.disabled = not premium or int(tier.get("level", 0)) > level() or claimed.has(int(tier.get("level", 0)) * 10 + 1)
        premium_claim.pressed.connect(_on_claim_pressed.bind(int(tier.get("level", 0)), true, info, premium_claim))
        card_body.add_child(premium_claim)
        grid.add_child(card)
    if _has_authenticated_cloud_session():
        var challenge_title := Label.new()
        challenge_title.text = "ЕЖЕДНЕВНЫЕ И ЕЖЕНЕДЕЛЬНЫЕ ЗАДАНИЯ"
        root.add_child(challenge_title)
        for challenge in challenges:
            var challenge_row := HBoxContainer.new()
            var challenge_label := Label.new()
            challenge_label.text = "%s  %d/%d  +%d CREDITS" % [str(challenge.get("id", "")), int(challenge.get("progress", 0)), int(challenge.get("target", 0)), int(challenge.get("credits", 0))]
            challenge_label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
            challenge_row.add_child(challenge_label)
            var challenge_button := Button.new()
            challenge_button.text = "ПОЛУЧИТЬ"
            challenge_button.disabled = bool(challenge.get("claimed", false)) or int(challenge.get("progress", 0)) < int(challenge.get("target", 0))
            challenge_button.pressed.connect(_on_claim_challenge_pressed.bind(str(challenge.get("id", "")), str(challenge.get("period_key", "")), info, challenge_button))
            challenge_row.add_child(challenge_button)
            root.add_child(challenge_row)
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
