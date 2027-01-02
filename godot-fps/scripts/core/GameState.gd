extends Node
const Economy = preload("res://scripts/core/EconomyBalance.gd")
signal currency_changed(credits: int, gold: int)
signal wallet_transaction_completed(tx_id: String, success: bool, result: Dictionary)
signal inventory_changed
signal progression_changed
signal match_reward_claimed(match_id: String, success: bool, result: Dictionary)
var credits := 1200
var gold := 50
var xp := 0
var battle_pass_level := 1
var inventory: Dictionary = {"weapons":["BT-AR01"],"masks":[],"gloves":[],"skins":[],"cases":[],"blueprints":[]}
var equipped_weapon_id := "BT-AR01"
var equipped_loadout: Dictionary = {"weapon":"BT-AR01","secondary":"BT-PT01","throwable":"M67-T","knife":"BT-BL01","specialization":"assault","helmet":"mask_default","mask":"mask_default","glove":"glove_01","outfit":"tactical_default","vest":"vest_01","consumables":"stim_pack","grenades":2,"stimulants":1}
var loadout_presets: Array[Dictionary] = [
    {"weapon":"BT-AR01","secondary":"BT-PT01","throwable":"M67-T","knife":"BT-BL01","specialization":"assault","helmet":"mask_default","mask":"mask_default","glove":"glove_01","outfit":"tactical_default","vest":"vest_01","consumables":"stim_pack","grenades":2,"stimulants":1},
    {"weapon":"BT-SMG01","secondary":"BT-PT01","throwable":"M18 White","knife":"BT-BL01","specialization":"recon","helmet":"mask_default","mask":"mask_default","glove":"glove_02","outfit":"tactical_default","vest":"vest_02","consumables":"adrenaline","grenades":1,"stimulants":2},
    {"weapon":"BT-SR01","secondary":"BT-PT01","throwable":"M67-T","knife":"BT-BL02","specialization":"marksman","helmet":"mask_default","mask":"mask_default","glove":"glove_03","outfit":"tactical_default","vest":"vest_03","consumables":"medkit","grenades":1,"stimulants":1},
    {"weapon":"BT-MG01","secondary":"BT-PT01","throwable":"M67-T","knife":"BT-BL01","specialization":"support","helmet":"mask_default","mask":"mask_default","glove":"glove_04","outfit":"tactical_default","vest":"vest_04","consumables":"medkit","grenades":2,"stimulants":0},
    {"weapon":"BT-SG01","secondary":"BT-PT01","throwable":"M18 White","knife":"BT-BL02","specialization":"breacher","helmet":"mask_default","mask":"mask_default","glove":"glove_05","outfit":"tactical_default","vest":"vest_05","consumables":"stim_pack","grenades":1,"stimulants":2}
]
var active_loadout_index := 0
var contracts: Dictionary = {"wins":0,"kills":0,"matches":0}
var profile_path := "user://black_tide_profile.cfg"
var cloud_request: HTTPRequest
var cloud_url := ""
var cloud_key := ""
var cloud_token := ""
var cloud_user_id := ""
var cloud_busy := false
var wallet_request: HTTPRequest
var reward_request: HTTPRequest
var reward_inflight_match_id := ""
var wallet_queue: Array[Dictionary] = []
var wallet_history: Array[Dictionary] = []
var wallet_inflight := false
var wallet_queue_path := "user://wallet_pending.json"
func _ready() -> void:
    cloud_request = HTTPRequest.new()
    cloud_request.name = "ProgressSyncRequest"
    add_child(cloud_request)
    cloud_request.request_completed.connect(_on_cloud_response)
    wallet_request = HTTPRequest.new()
    wallet_request.name = "WalletApplyRequest"
    add_child(wallet_request)
    wallet_request.request_completed.connect(_on_wallet_response)
    reward_request = HTTPRequest.new()
    reward_request.name = "MatchRewardClaimRequest"
    add_child(reward_request)
    reward_request.request_completed.connect(_on_match_reward_response)
    load_profile()
    _load_cloud_session()
    _load_wallet_queue()
    _flush_wallet_queue()
func add_currency(kind: String, amount: int) -> void:
    apply_wallet_delta(kind,amount,"gameplay_reward")
func add_match_rewards(_base_credits: int, base_xp: int, _credit_mult: float, xp_mult: float) -> void:
    # Currency is never granted from client-provided match totals. Claim it with
    # claim_match_reward(match_id) after the server finalizes the match.
    xp += roundi(base_xp*xp_mult)
    battle_pass_level = Economy.level_from_xp(xp)
    contracts["matches"] = int(contracts.get("matches",0))+1
    progression_changed.emit()
    save_profile()
func set_equipped_loadout(loadout: Dictionary) -> void:
    for slot in ["weapon","secondary","throwable","knife","specialization","helmet","mask","glove","outfit","vest","consumables","grenades","stimulants"]:
        if not loadout.has(slot):
            continue
        if slot in ["grenades", "stimulants"]:
            equipped_loadout[slot] = maxi(0, int(loadout[slot]))
        else:
            var item_id := str(loadout[slot]).strip_edges()
            if not item_id.is_empty():
                equipped_loadout[slot] = item_id
    equipped_weapon_id = str(equipped_loadout.get("weapon",equipped_weapon_id))
    if active_loadout_index >= 0 and active_loadout_index < loadout_presets.size():
        loadout_presets[active_loadout_index] = equipped_loadout.duplicate(true)
    save_profile()
    inventory_changed.emit()

func select_loadout(index: int) -> bool:
    if index < 0 or index >= loadout_presets.size():
        return false
    if active_loadout_index >= 0 and active_loadout_index < loadout_presets.size():
        loadout_presets[active_loadout_index] = equipped_loadout.duplicate(true)
    active_loadout_index = index
    equipped_loadout = _normalized_loadout(loadout_presets[index])
    equipped_weapon_id = str(equipped_loadout.get("weapon","BT-AR01"))
    save_profile()
    inventory_changed.emit()
    return true


func get_loadout_preset(index: int) -> Dictionary:
    if index < 0 or index >= loadout_presets.size():
        return {}
    return _normalized_loadout(loadout_presets[index])

func _normalized_loadout(source: Dictionary) -> Dictionary:
    var result := {
        "weapon":"BT-AR01", "secondary":"BT-PT01", "throwable":"M67-T",
        "knife":"BT-BL01", "specialization":"assault", "helmet":"mask_default",
        "mask":"mask_default", "glove":"glove_01", "outfit":"tactical_default",
        "vest":"vest_01", "consumables":"stim_pack", "grenades":2, "stimulants":1
    }
    for key in source.keys():
        result[key] = source[key]
    return result

func set_equipped_item(slot: String, item_id: String) -> void:
    if slot.is_empty() or item_id.is_empty():
        return
    equipped_loadout[slot] = item_id
    if slot == "weapon":
        equipped_weapon_id = item_id
    if active_loadout_index >= 0 and active_loadout_index < loadout_presets.size():
        loadout_presets[active_loadout_index] = equipped_loadout.duplicate(true)
    save_profile()
    inventory_changed.emit()

func unlock_item(kind: String, item_id: String) -> void:
    if not inventory.has(kind): inventory[kind]=[]
    if not inventory[kind].has(item_id):
        inventory[kind].append(item_id)
        inventory_changed.emit()
        save_profile()
func save_profile() -> void:
    var cfg := ConfigFile.new()
    cfg.set_value("wallet","credits",credits)
    cfg.set_value("wallet","gold",gold)
    cfg.set_value("wallet","history",wallet_history)
    cfg.set_value("progress","xp",xp)
    cfg.set_value("progress","battle_pass_level",battle_pass_level)
    cfg.set_value("progress","contracts",contracts)
    cfg.set_value("inventory","items",inventory)
    cfg.set_value("loadout","equipped",equipped_loadout)
    cfg.set_value("loadout","weapon_id",equipped_weapon_id)
    cfg.set_value("loadout","presets",loadout_presets)
    cfg.set_value("loadout","active_index",active_loadout_index)
    cfg.save(profile_path)
    sync_cloud()
func load_profile() -> void:
    var cfg := ConfigFile.new()
    if cfg.load(profile_path)!=OK: return
    credits=int(cfg.get_value("wallet","credits",1200))
    gold=int(cfg.get_value("wallet","gold",50))
    var saved_history: Variant = cfg.get_value("wallet","history",[])
    if saved_history is Array:
        wallet_history.assign(saved_history)
    xp=int(cfg.get_value("progress","xp",0))
    battle_pass_level=int(cfg.get_value("progress","battle_pass_level",1))
    contracts=cfg.get_value("progress","contracts",contracts)
    inventory=cfg.get_value("inventory","items",inventory)
    if not inventory.has("blueprints"):
        inventory["blueprints"] = []
    equipped_loadout=cfg.get_value("loadout","equipped",equipped_loadout)
    equipped_weapon_id=str(cfg.get_value("loadout","weapon_id",equipped_loadout.get("weapon","BT-AR01")))
    active_loadout_index = clampi(int(cfg.get_value("loadout","active_index",0)),0,4)
    var saved_presets: Variant = cfg.get_value("loadout","presets",[])
    if saved_presets is Array:
        for index in range(mini(saved_presets.size(), loadout_presets.size())):
            var preset: Variant = saved_presets[index]
            if preset is Dictionary:
                loadout_presets[index] = _normalized_loadout(preset)
    equipped_loadout = _normalized_loadout(equipped_loadout)
    equipped_weapon_id = str(equipped_loadout.get("weapon", equipped_weapon_id))

func configure_cloud_session(url: String, publishable_key: String, access_token: String, user_id: String) -> void:
    cloud_url = url.trim_suffix("/")
    cloud_key = publishable_key
    cloud_token = access_token
    cloud_user_id = user_id
    _save_cloud_session()

func _load_cloud_session() -> void:
    var cfg := ConfigFile.new()
    if cfg.load("user://supabase_session.cfg") != OK:
        return
    cloud_url = str(cfg.get_value("supabase","url",""))
    cloud_key = str(cfg.get_value("supabase","publishable_key",""))
    cloud_token = str(cfg.get_value("supabase","access_token",""))
    cloud_user_id = str(cfg.get_value("supabase","user_id",""))

func _save_cloud_session() -> void:
    var cfg := ConfigFile.new()
    cfg.set_value("supabase","url",cloud_url)
    cfg.set_value("supabase","publishable_key",cloud_key)
    cfg.set_value("supabase","access_token",cloud_token)
    cfg.set_value("supabase","user_id",cloud_user_id)
    cfg.save("user://supabase_session.cfg")

func clear_cloud_session() -> void:
    cloud_url = ""
    cloud_key = ""
    cloud_token = ""
    cloud_user_id = ""
    var cfg := ConfigFile.new()
    cfg.save("user://supabase_session.cfg")

func sync_cloud() -> void:
    if cloud_busy or cloud_url.is_empty() or cloud_key.is_empty() or cloud_token.is_empty() or cloud_user_id.is_empty():
        return
    if not is_instance_valid(cloud_request):
        return
    var payload := {
        "user_id": cloud_user_id,
        "progress": {"xp": xp, "battle_pass_level": battle_pass_level, "contracts": contracts, "inventory": inventory}
    }
    var headers := PackedStringArray([
        "apikey: " + cloud_key,
        "Authorization: Bearer " + cloud_token,
        "Content-Type: application/json",
        "Prefer: resolution=merge-duplicates,return=minimal"
    ])
    var endpoint := cloud_url + "/rest/v1/black_tide_progress?on_conflict=user_id"
    cloud_busy = true
    var err := cloud_request.request(endpoint,headers,HTTPClient.METHOD_POST,JSON.stringify(payload))
    if err != OK:
        cloud_busy = false
        push_warning("BLACK TIDE cloud sync could not start: %s" % error_string(err))

func _on_cloud_response(_result: int, response_code: int, _headers: PackedStringArray, _body: PackedByteArray) -> void:
    cloud_busy = false
    if response_code < 200 or response_code >= 300:
        push_warning("BLACK TIDE cloud sync returned HTTP %d" % response_code)


func apply_authoritative_wallet(wallet: Dictionary) -> void:
    if not bool(wallet.get("ok",false)):
        return
    credits = maxi(0,int(wallet.get("credits",credits)))
    gold = maxi(0,int(wallet.get("gold",gold)))
    currency_changed.emit(credits,gold)
    save_profile()

func apply_wallet_delta(kind: String, amount: int, reason: String, reference_id: String = "") -> String:
    if amount >= 0 or not ["credits", "gold"].has(kind):
        return ""
    if kind == "credits" and credits + amount < 0:
        return ""
    if kind == "gold" and gold + amount < 0:
        return ""
    var tx_id := _new_transaction_id()
    if kind == "gold":
        gold += amount
    else:
        credits += amount
    currency_changed.emit(credits, gold)
    var entry := {"tx_id":tx_id,"currency":kind,"amount":amount,"reason":reason,"reference_id":reference_id}
    wallet_queue.append(entry)
    var history_entry := entry.duplicate(true)
    history_entry["created_at"] = Time.get_datetime_string_from_system(true)
    wallet_history.append(history_entry)
    while wallet_history.size() > 50:
        wallet_history.pop_front()
    save_profile()
    _save_wallet_queue()
    _flush_wallet_queue()
    return tx_id

func claim_match_reward(match_id: String) -> bool:
    var normalized_match_id := match_id.strip_edges()
    if normalized_match_id.is_empty() or reward_inflight_match_id != "":
        return false
    if cloud_url.is_empty() or cloud_key.is_empty() or cloud_token.is_empty():
        push_warning("BLACK TIDE match reward claim deferred: cloud session is unavailable.")
        return false
    if not is_instance_valid(reward_request):
        return false
    var headers := PackedStringArray([
        "apikey: " + cloud_key,
        "Authorization: Bearer " + cloud_token,
        "Content-Type: application/json"
    ])
    reward_inflight_match_id = normalized_match_id
    var endpoint := cloud_url + "/rest/v1/rpc/bt_match_reward_claim"
    var err := reward_request.request(endpoint, headers, HTTPClient.METHOD_POST,
        JSON.stringify({"p_match_id": normalized_match_id}))
    if err != OK:
        reward_inflight_match_id = ""
        push_warning("BLACK TIDE match reward claim could not start: %s" % error_string(err))
        return false
    return true

func _on_match_reward_response(_result: int, code: int, _headers: PackedStringArray, body: PackedByteArray) -> void:
    var match_id := reward_inflight_match_id
    reward_inflight_match_id = ""
    var parsed: Variant = JSON.parse_string(body.get_string_from_utf8())
    var result: Dictionary = parsed if parsed is Dictionary else {}
    var success := code >= 200 and code < 300 and bool(result.get("ok", false))
    if success:
        credits = maxi(0, int(result.get("credits", credits)))
        gold = maxi(0, int(result.get("gold", gold)))
        currency_changed.emit(credits, gold)
        var current_scene: Node = get_tree().current_scene
        var progression: Node = current_scene.find_child("ProgressionSystem",true,false) if current_scene != null else null
        if progression and progression.has_method("apply_authoritative_wallet"):
            progression.call("apply_authoritative_wallet",credits,gold)
        else:
            var active_scene: Node = get_tree().current_scene
            var store: Node = active_scene.find_child("StoreSystem",true,false) if active_scene != null else null
            if store:
                store.set("credits",credits)
                store.set("gold",gold)
        save_profile()
    else:
        push_warning("BLACK TIDE server match reward claim failed (HTTP %d): %s" % [code, str(result.get("message", result.get("code", "unknown_error")))])
    match_reward_claimed.emit(match_id, success, result)

func _new_transaction_id() -> String:
    var crypto := Crypto.new()
    var hex := crypto.generate_random_bytes(16).hex_encode()
    return "%s-%s-%s-%s-%s" % [hex.substr(0,8),hex.substr(8,4),hex.substr(12,4),hex.substr(16,4),hex.substr(20,12)]

func _load_wallet_queue() -> void:
    if not FileAccess.file_exists(wallet_queue_path):
        return
    var parsed = JSON.parse_string(FileAccess.get_file_as_string(wallet_queue_path))
    if parsed is Array:
        wallet_queue.assign(parsed)

func _save_wallet_queue() -> void:
    var file := FileAccess.open(wallet_queue_path, FileAccess.WRITE)
    if file:
        file.store_string(JSON.stringify(wallet_queue))

func _flush_wallet_queue() -> void:
    if wallet_inflight or wallet_queue.is_empty() or cloud_url.is_empty() or cloud_key.is_empty() or cloud_token.is_empty():
        return
    var entry: Dictionary = wallet_queue[0]
    var headers := PackedStringArray(["apikey: " + cloud_key, "Authorization: Bearer " + cloud_token, "Content-Type: application/json"])
    wallet_inflight = true
    var err := wallet_request.request(cloud_url + "/functions/v1/bt-wallet", headers, HTTPClient.METHOD_POST, JSON.stringify(entry))
    if err != OK:
        wallet_inflight = false

func _on_wallet_response(_result: int, code: int, _headers: PackedStringArray, body: PackedByteArray) -> void:
    wallet_inflight = false
    if code >= 200 and code < 300 and not wallet_queue.is_empty():
        var completed: Dictionary = wallet_queue[0]
        var parsed: Variant = JSON.parse_string(body.get_string_from_utf8())
        var result: Dictionary = {}
        var success := false
        if parsed is Dictionary:
            var server_result: Variant = parsed.get("result", {})
            if server_result is Dictionary:
                result = server_result
                success = bool(parsed.get("ok", false)) and bool(result.get("ok", false))
        if success:
            credits = int(result.get("credits", credits))
            gold = int(result.get("gold", gold))
        else:
            # A 2xx response with an application-level rejection must roll back
            # the optimistic local debit just like a permanent HTTP rejection.
            if str(completed.get("currency", "")) == "gold":
                gold = maxi(0, gold - int(completed.get("amount", 0)))
            else:
                credits = maxi(0, credits - int(completed.get("amount", 0)))
        currency_changed.emit(credits, gold)
        wallet_queue.pop_front()
        _save_wallet_queue()
        wallet_transaction_completed.emit(str(completed.get("tx_id", "")), success, result)
        save_profile()
        _flush_wallet_queue()
    elif code >= 400 and code < 500 and not wallet_queue.is_empty():
        var rejected: Dictionary = wallet_queue.pop_front()
        if str(rejected.get("currency", "")) == "gold":
            gold = maxi(0, gold - int(rejected.get("amount", 0)))
        else:
            credits = maxi(0, credits - int(rejected.get("amount", 0)))
        currency_changed.emit(credits, gold)
        _save_wallet_queue()
        wallet_transaction_completed.emit(str(rejected.get("tx_id", "")), false, {"error":"http_%d" % code})
        save_profile()
        push_warning("BLACK TIDE wallet transaction rejected permanently (HTTP %d)" % code)
        _flush_wallet_queue()
    else:
        push_warning("BLACK TIDE wallet sync deferred; local transaction retained (HTTP %d)" % code)

func grant_contract_reward(contract_id: String, credits_reward: int, gold_reward: int = 0) -> void:
    if credits_reward != 0: apply_wallet_delta("credits",credits_reward,"contract:"+contract_id,contract_id)
    if gold_reward != 0: apply_wallet_delta("gold",gold_reward,"contract:"+contract_id,contract_id)

func grant_battle_pass_reward(level: int, reward_id: String, credits_reward: int = 0, gold_reward: int = 0) -> void:
    var reference := "pass:%d:%s" % [level,reward_id]
    if credits_reward != 0: apply_wallet_delta("credits",credits_reward,"battle_pass",reference)
    if gold_reward != 0: apply_wallet_delta("gold",gold_reward,"battle_pass",reference)
