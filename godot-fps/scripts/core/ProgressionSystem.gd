extends Node
class_name BlackTideProgression
signal wallet_changed(credits: int,gold: int,keys: int,event_tokens: int)
signal xp_changed(level: int,xp: int,season_xp: int)
signal contract_completed(contract_id: String)
signal reward_claimed(reward_id: String)
const SAVE_PATH := "user://black_tide_progression.json"
const Economy = preload("res://scripts/core/EconomyBalance.gd")
const CONTRACTS := [
    {"id":"rifle_20","title":"Уничтожить 20 противников","target":20,"reward":450,"kind":"kills"},
    {"id":"headshots_5","title":"Сделать 5 попаданий в голову","target":5,"reward":350,"kind":"headshots"},
    {"id":"wins_3","title":"Одержать 3 победы","target":3,"reward":700,"kind":"wins"}
]
var wallet := {"credits":1200,"gold":50,"case_keys":2,"event_tokens":0}
var level := 1
var xp := 0
var season_xp := 0
var stats := {"kills":0,"deaths":0,"wins":0,"losses":0,"headshots":0,"assists":0,"dominations":0,"suicides":0,"best_score":0,"max_kills":0,"matches_played":0,"play_time_seconds":0,"weapon_kills":{},"favorite_maps":{},"match_history":[]}
var contract_progress := {"rifle_20":0,"headshots_5":0,"wins_3":0}
var claimed: Array[String] = []
var battle_pass_premium := false
var _current_match_map := "shlyuz"
var _current_match_started_msec := 0
var _current_match_kills := 0
func _ready() -> void:
    load_progress()
    var store := get_node_or_null("../StoreSystem")
    if store:
        wallet.credits = int(store.get("credits"))
        wallet.gold = int(store.get("gold"))
        _save()
    else:
        _sync_store_wallet()
func add_currency(kind: String,amount: int) -> bool:
    if not wallet.has(kind) or amount < 0: return false
    wallet[kind] = int(wallet[kind])+amount
    _save()
    _sync_store_wallet()
    wallet_changed.emit(wallet.credits,wallet.gold,wallet.case_keys,wallet.event_tokens)
    return true
func add_match_xp(amount: int) -> void:
    if amount <= 0: return
    xp += amount
    season_xp += amount
    var season_events := get_node_or_null("../SeasonEventManager")
    if season_events:
        season_events.add_season_xp(amount)
    var battle_pass := get_node_or_null("../BattlePassMenu")
    if battle_pass:
        battle_pass.add_match_xp(amount)
    while xp >= _xp_for_next_level():
        xp -= _xp_for_next_level()
        level += 1
    _save()
    _sync_store_wallet()
    xp_changed.emit(level,xp,season_xp)
    wallet_changed.emit(wallet.credits,wallet.gold,wallet.case_keys,wallet.event_tokens)
func record_event(kind: String,amount: int=1) -> void:
    if amount <= 0: return
    var season_events := get_node_or_null("../SeasonEventManager")
    if season_events:
        season_events.record_event(kind,amount)
    if stats.has(kind): stats[kind] = int(stats[kind])+amount
    for contract in CONTRACTS:
        if contract.kind == kind and contract_progress.has(contract.id):
            var before := int(contract_progress[contract.id])
            contract_progress[contract.id] = mini(int(contract.target),before+amount)
            if before < int(contract.target) and int(contract_progress[contract.id]) >= int(contract.target):
                contract_completed.emit(str(contract.id))
    _save()
func begin_match(map_id: String) -> void:
    _current_match_map = map_id.strip_edges() if not map_id.strip_edges().is_empty() else "shlyuz"
    _current_match_started_msec = Time.get_ticks_msec()
    _current_match_kills = 0

func record_kill(weapon_class: String, headshot: bool = false, domination: bool = false) -> void:
    record_event("kills")
    _current_match_kills += 1
    var classes: Dictionary = stats.get("weapon_kills", {})
    var key := weapon_class.strip_edges().to_lower()
    if key.is_empty():
        key = "unknown"
    classes[key] = int(classes.get(key, 0)) + 1
    stats["weapon_kills"] = classes
    if headshot:
        record_event("headshots")
    if domination:
        record_event("dominations")
    _save()

func record_death(suicide: bool = false) -> void:
    record_event("deaths")
    if suicide:
        record_event("suicides")

func record_assist() -> void:
    record_event("assists")

func record_dominance() -> void:
    record_event("dominations")

func get_current_match_kills() -> int:
    return _current_match_kills

func get_favorite_map() -> String:
    var maps: Dictionary = stats.get("favorite_maps", {})
    var favorite := ""
    var best := 0
    for map_id in maps:
        if int(maps[map_id]) > best:
            best = int(maps[map_id])
            favorite = str(map_id)
    return favorite

func claim_contract(contract_id: String) -> bool:
    var cloud_state := get_node_or_null("/root/BlackTideGameState")
    if cloud_state != null and not str(cloud_state.get("cloud_token")).is_empty():
        return false
    for contract in CONTRACTS:
        if contract.id == contract_id and int(contract_progress[contract_id]) >= int(contract.target) and not claimed.has(contract_id):
            claimed.append(contract_id)
            wallet.credits += int(contract.reward)
            _save()
            _sync_store_wallet()
            wallet_changed.emit(wallet.credits,wallet.gold,wallet.case_keys,wallet.event_tokens)
            reward_claimed.emit(contract_id)
            return true
    return false
func get_contracts() -> Array[Dictionary]:
    var result: Array[Dictionary] = []
    for contract in CONTRACTS:
        var item: Dictionary = contract.duplicate(true)
        item["progress"] = int(contract_progress[item.id])
        item["claimed"] = claimed.has(item.id)
        result.append(item)
    return result
func get_kd() -> float:
    return float(stats.kills)/maxf(1.0,float(stats.deaths))
func get_win_rate() -> float:
    return 100.0*float(stats.wins)/maxf(1.0,float(stats.wins+stats.losses))
func _xp_for_next_level() -> int:
    return Economy.xp_next(level)
func save_progress() -> void:
    _save()
func load_progress() -> void:
    if not FileAccess.file_exists(SAVE_PATH):
        _save()
        return
    var file := FileAccess.open(SAVE_PATH,FileAccess.READ)
    if file == null: return
    var parsed = JSON.parse_string(file.get_as_text())
    if parsed is Dictionary:
        wallet.merge(parsed.get("wallet",{}),true)
        level = clampi(int(parsed.get("level",level)),1,500)
        xp = maxi(0,int(parsed.get("xp",xp)))
        xp = mini(xp,Economy.xp_next(level)-1)
        season_xp = int(parsed.get("season_xp",season_xp))
        stats.merge(parsed.get("stats",{}),true)
        contract_progress.merge(parsed.get("contract_progress",{}),true)
        claimed.assign(parsed.get("claimed",[]))
        battle_pass_premium = bool(parsed.get("battle_pass_premium",false))
    wallet_changed.emit(wallet.credits,wallet.gold,wallet.case_keys,wallet.event_tokens)
    xp_changed.emit(level,xp,season_xp)
func _save() -> void:
    var data := {"wallet":wallet,"level":level,"xp":xp,"season_xp":season_xp,"stats":stats,"contract_progress":contract_progress,"claimed":claimed,"battle_pass_premium":battle_pass_premium}
    var file := FileAccess.open(SAVE_PATH,FileAccess.WRITE)
    if file: file.store_string(JSON.stringify(data))

func award_match(kills: int, won: bool, result_data: Dictionary = {}) -> void:
    var safe_kills := maxi(0, kills)
    if safe_kills > _current_match_kills:
        record_event("kills", safe_kills - _current_match_kills)
        _current_match_kills = safe_kills
    record_event("wins" if won else "losses")
    stats["matches_played"] = int(stats.get("matches_played", 0)) + 1
    var score := maxi(0, int(result_data.get("score", safe_kills)))
    stats["best_score"] = maxi(int(stats.get("best_score", 0)), score)
    stats["max_kills"] = maxi(int(stats.get("max_kills", 0)), safe_kills)
    var duration := 0
    if _current_match_started_msec > 0:
        duration = maxi(0, int((Time.get_ticks_msec() - _current_match_started_msec) / 1000))
    stats["play_time_seconds"] = int(stats.get("play_time_seconds", 0)) + duration
    var map_id := str(result_data.get("map", _current_match_map))
    var maps: Dictionary = stats.get("favorite_maps", {})
    maps[map_id] = int(maps.get(map_id, 0)) + 1
    stats["favorite_maps"] = maps
    var history: Array = stats.get("match_history", [])
    history.push_front({"timestamp": int(Time.get_unix_time_from_system()), "map": map_id, "mode": str(result_data.get("mode", "team_deathmatch")), "result": "WIN" if won else "LOSS", "kills": safe_kills, "score": score, "duration_seconds": duration})
    while history.size() > 50:
        history.pop_back()
    stats["match_history"] = history
    _current_match_started_msec = 0
    # Match credits are issued only by bt_match_reward_claim after the server finalizes the result.
    add_match_xp(150 + safe_kills * 50 + (100 if won else 0))
    _save()

func apply_authoritative_wallet(credits: int, gold: int) -> void:
    wallet["credits"] = maxi(0,credits)
    wallet["gold"] = maxi(0,gold)
    _save()
    _sync_store_wallet()
    wallet_changed.emit(wallet.credits,wallet.gold,wallet.case_keys,wallet.event_tokens)

func _sync_store_wallet() -> void:
    var store := get_node_or_null("../StoreSystem")
    if store == null:
        return
    store.set("credits",int(wallet.credits))
    store.set("gold",int(wallet.gold))
    if store.has_method("save_local"):
        store.call("save_local")
