extends Node
class_name BlackTideSeasonEvents

signal task_progress_changed(task_id: String, progress: int, target: int)
signal reward_claimed(task_id: String, reward: Dictionary)

const SAVE_PATH := "user://black_tide_season01_events.cfg"
const DAILY := [
    {"id":"daily_kills","title":"Патруль: 10 устранений","kind":"kills","target":10,"credits":250,"tokens":1},
    {"id":"daily_headshots","title":"Точность: 2 попадания в голову","kind":"headshots","target":2,"credits":200,"tokens":1},
    {"id":"daily_match","title":"Дежурство: сыграть матч","kind":"matches","target":1,"credits":180,"tokens":1},
    {"id":"daily_grenade","title":"Сапёр: применить гранату","kind":"grenades","target":1,"credits":150,"tokens":1}
]
const WEEKLY := [
    {"id":"weekly_kills","title":"Штурм: 30 устранений","kind":"kills","target":30,"credits":900,"tokens":3},
    {"id":"weekly_wins","title":"Победная серия: 5 побед","kind":"wins","target":5,"credits":1100,"tokens":4},
    {"id":"weekly_matches","title":"Оперативная группа: 5 матчей","kind":"matches","target":5,"credits":700,"tokens":3},
    {"id":"weekly_headshots","title":"Мастер меткости: 15 хэдшотов","kind":"headshots","target":15,"credits":850,"tokens":3}
]
const SEASON_REWARDS := [
    {"level":5,"id":"season01_mask_frost","type":"mask","item":"bt_mask_season01_frost"},
    {"level":10,"id":"season01_skin_north","type":"skin","item":"bt_skin_season01_north"},
    {"level":20,"id":"season01_outfit_warden","type":"outfit","item":"bt_outfit_season01_warden"},
    {"level":35,"id":"season01_weapon_blueprint","type":"blueprint","item":"bt_blueprint_season01"},
    {"level":50,"id":"season01_operator_ice","type":"operator","item":"bt_operator_season01_ice"}
]
var daily_progress: Dictionary = {}
var weekly_progress: Dictionary = {}
var claimed: Array[String] = []
var season_claimed: Array[String] = []
var daily_key := ""
var weekly_key := ""
var season_xp := 0
var cloud_tasks: Dictionary = {}

func _ready() -> void:
    _load()
    if _has_authenticated_cloud_session():
        call_deferred("_sync_cloud_tasks")
    else:
        _refresh_periods()

func record_event(kind: String, amount: int = 1) -> void:
    if amount <= 0 or _has_authenticated_cloud_session():
        return
    _refresh_periods()
    var normalized := "grenades" if kind == "grenade" else kind
    for task in DAILY:
        var matches_daily := str(task.kind) == normalized or (str(task.kind) == "matches" and kind in ["wins","losses"])
        if matches_daily:
            daily_progress[task.id] = mini(int(task.target),int(daily_progress.get(task.id,0))+amount)
            task_progress_changed.emit(str(task.id),int(daily_progress[task.id]),int(task.target))
    for task in WEEKLY:
        var matches_weekly := str(task.kind) == normalized or (str(task.kind) == "matches" and kind in ["wins","losses"])
        if matches_weekly:
            weekly_progress[task.id] = mini(int(task.target),int(weekly_progress.get(task.id,0))+amount)
            task_progress_changed.emit(str(task.id),int(weekly_progress[task.id]),int(task.target))
    _save()

func add_season_xp(amount: int) -> void:
    if _has_authenticated_cloud_session():
        return
    season_xp = maxi(0,season_xp+amount)
    _save()

func get_season_level() -> int:
    return mini(50,1+int(season_xp/1000))

func get_season_rewards() -> Array[Dictionary]:
    var result: Array[Dictionary] = []
    for reward in SEASON_REWARDS:
        result.append(reward.duplicate(true))
    return result

func get_tasks() -> Array[Dictionary]:
    if not _has_authenticated_cloud_session():
        _refresh_periods()
    var rows: Array[Dictionary] = []
    for task in DAILY:
        var row: Dictionary = task.duplicate(true)
        row["progress"] = int(cloud_tasks.get(str(task.id),{}).get("progress",daily_progress.get(task.id,0)))
        row["claimed"] = bool(cloud_tasks.get(str(task.id),{}).get("claimed",claimed.has(str(task.id))))
        row["period_key"] = str(cloud_tasks.get(str(task.id),{}).get("period_key",""))
        row["period"] = "daily"
        rows.append(row)
    for task in WEEKLY:
        var row: Dictionary = task.duplicate(true)
        row["progress"] = int(cloud_tasks.get(str(task.id),{}).get("progress",weekly_progress.get(task.id,0)))
        row["claimed"] = bool(cloud_tasks.get(str(task.id),{}).get("claimed",claimed.has(str(task.id))))
        row["period_key"] = str(cloud_tasks.get(str(task.id),{}).get("period_key",""))
        row["period"] = "weekly"
        rows.append(row)
    return rows

func claim_task(task_id: String) -> bool:
    if _has_authenticated_cloud_session():
        var manager := _match_manager()
        var task: Dictionary = cloud_tasks.get(task_id,{})
        if manager == null or task.is_empty():
            return false
        var response: Variant = await manager.call("_rpc","bt_battle_pass_claim_task",{
            "p_challenge_id":task_id,
            "p_period_key":str(task.get("period_key",""))
        })
        if not (response is Dictionary) or not bool(response.get("ok",false)):
            return false
        cloud_tasks[task_id]["claimed"] = true
        _apply_cloud_reward(response)
        await _sync_cloud_tasks()
        return true
    _refresh_periods()
    for task in DAILY + WEEKLY:
        if str(task.id) != task_id or claimed.has(task_id):
            continue
        var progress := int(daily_progress.get(task_id,0)) if str(task.id).begins_with("daily_") else int(weekly_progress.get(task_id,0))
        if progress < int(task.target):
            return false
        var progression := get_node_or_null("/root/BlackTide/ProgressionSystem")
        if progression:
            progression.add_currency("credits",int(task.credits))
            progression.add_currency("event_tokens",int(task.tokens))
        claimed.append(task_id)
        var reward := {"credits":int(task.credits),"event_tokens":int(task.tokens)}
        reward_claimed.emit(task_id,reward)
        _save()
        return true
    return false

func claim_season_reward(reward_id: String) -> bool:
    if _has_authenticated_cloud_session():
        return false
    for reward in SEASON_REWARDS:
        if str(reward.id) != reward_id or get_season_level() < int(reward.level) or season_claimed.has(reward_id):
            continue
        var store := get_node_or_null("/root/BlackTide/StoreSystem")
        if store == null or not store.unlock_item(str(reward.item)):
            return false
        season_claimed.append(reward_id)
        _save()
        reward_claimed.emit(reward_id,reward)
        return true
    return false

func _refresh_periods() -> void:
    var now := Time.get_datetime_dict_from_system()
    var next_day := "%04d-%02d-%02d" % [int(now.year),int(now.month),int(now.day)]
    var next_week := _iso_week_key(int(now.year),int(now.month),int(now.day))
    if daily_key != next_day:
        daily_key = next_day
        daily_progress.clear()
        for task in DAILY:
            daily_progress[task.id] = 0
        for task in DAILY:
            claimed.erase(str(task.id))
    if weekly_key != next_week:
        weekly_key = next_week
        weekly_progress.clear()
        for task in WEEKLY:
            weekly_progress[task.id] = 0
        for task in WEEKLY:
            claimed.erase(str(task.id))
    _save()


static func _iso_week_key(year: int, month: int, day: int) -> String:
    var date_unix := Time.get_unix_time_from_datetime_dict({"year":year,"month":month,"day":day,"hour":0,"minute":0,"second":0})
    var weekday := int(Time.get_datetime_dict_from_unix_time(date_unix).weekday)
    var monday_offset := (weekday + 6) % 7
    var monday_unix := date_unix - monday_offset * 86400
    var thursday := Time.get_datetime_dict_from_unix_time(monday_unix + 3 * 86400)
    var iso_year := int(thursday.year)
    var jan4_unix := Time.get_unix_time_from_datetime_dict({"year":iso_year,"month":1,"day":4,"hour":0,"minute":0,"second":0})
    var jan4_weekday := int(Time.get_datetime_dict_from_unix_time(jan4_unix).weekday)
    var jan4_monday_offset := (jan4_weekday + 6) % 7
    var first_monday := jan4_unix - jan4_monday_offset * 86400
    var week_number := int(floor(float(monday_unix - first_monday) / 604800.0)) + 1
    return "%04d-W%02d" % [iso_year,week_number]

func _load() -> void:
    var config := ConfigFile.new()
    if config.load(SAVE_PATH) != OK:
        return
    daily_key = str(config.get_value("season","daily_key",""))
    weekly_key = str(config.get_value("season","weekly_key",""))
    daily_progress = config.get_value("season","daily_progress",{})
    weekly_progress = config.get_value("season","weekly_progress",{})
    claimed.assign(config.get_value("season","claimed",[]))
    season_claimed.assign(config.get_value("season","season_claimed",[]))
    season_xp = int(config.get_value("season","xp",0))

func _save() -> void:
    var config := ConfigFile.new()
    config.set_value("season","daily_key",daily_key)
    config.set_value("season","weekly_key",weekly_key)
    config.set_value("season","daily_progress",daily_progress)
    config.set_value("season","weekly_progress",weekly_progress)
    config.set_value("season","claimed",claimed)
    config.set_value("season","season_claimed",season_claimed)
    config.set_value("season","xp",season_xp)
    config.save(SAVE_PATH)


func _match_manager() -> Node:
    return get_tree().root.find_child("MultiplayerMatchManager",true,false)

func _sync_cloud_tasks() -> void:
    var manager := _match_manager()
    if manager == null:
        return
    var response: Variant = await manager.call("_rpc","bt_battle_pass_snapshot",{})
    if not (response is Dictionary) or not bool(response.get("ok",false)) or not bool(response.get("active",false)):
        return
    season_xp = int(response.get("xp",0))
    cloud_tasks.clear()
    for task in response.get("challenges",[]):
        if task is Dictionary:
            cloud_tasks[str(task.get("id",""))] = task.duplicate(true)

func _apply_cloud_reward(response: Dictionary) -> void:
    var wallet: Dictionary = response.get("wallet",{})
    var state := get_node_or_null("/root/BlackTideGameState")
    if state != null and state.has_method("apply_authoritative_wallet") and not wallet.is_empty():
        state.call("apply_authoritative_wallet",{"ok":true,"credits":int(wallet.get("credits",0)),"gold":int(wallet.get("gold",0))})
    var progression := get_node_or_null("/root/BlackTide/ProgressionSystem")
    if progression != null:
        var wallet_state: Dictionary = progression.get("wallet")
        wallet_state["credits"] = int(wallet.get("credits",wallet_state.get("credits",0)))
        wallet_state["gold"] = int(wallet.get("gold",wallet_state.get("gold",0)))
        wallet_state["event_tokens"] = int(wallet_state.get("event_tokens",0))+int(response.get("event_tokens",0))
        progression.set("wallet",wallet_state)
        if progression.has_method("save_progress"):
            progression.call("save_progress")

func _has_authenticated_cloud_session() -> bool:
    var state := get_node_or_null("/root/BlackTideGameState")
    return state != null and not str(state.get("cloud_token")).is_empty()
