extends Node
class_name BlackTideGloryRoadSystem
signal cups_changed(cups: int, league: String)
signal reward_claimed(reward_id: String)
const SAVE_PATH := "user://black_tide_glory.json"
const LEAGUES := [{"name":"Бронзовая","min":0,"credits":0,"xp":0},{"name":"Серебряная","min":5000,"credits":10,"xp":10},{"name":"Золотая","min":20000,"credits":20,"xp":20},{"name":"Платиновая","min":50000,"credits":35,"xp":40},{"name":"Высшая лига","min":100000,"credits":60,"xp":70}]
const REWARDS := [{"id":"glory_500","cups":500,"name":"Золотые слитки","kind":"gold","amount":10},{"id":"glory_1500","cups":1500,"name":"Ключи кейсов","kind":"case_keys","amount":2},{"id":"glory_3000","cups":3000,"name":"Очки мастерства","kind":"mastery","amount":3},{"id":"glory_7500","cups":7500,"name":"Высший кейс","kind":"high_case","amount":1},{"id":"glory_15000","cups":15000,"name":"Редкий камуфляж","kind":"camo","amount":1},{"id":"glory_30000","cups":30000,"name":"Элитная маска","kind":"mask","amount":1},{"id":"glory_60000","cups":60000,"name":"Легендарный камуфляж","kind":"camo_legendary","amount":1},{"id":"glory_100000","cups":100000,"name":"Кубок высшей лиги","kind":"gold","amount":100}]
var cups: int = 0
var claimed: Array[String] = []
func _ready() -> void:
    _load()
func league_data() -> Dictionary:
    var current: Dictionary = LEAGUES[0]
    for league in LEAGUES:
        if cups >= int(league.min): current = league
    return current
func league_name() -> String: return str(league_data().name)
func credit_bonus() -> int: return int(league_data().credits)
func xp_bonus() -> int: return int(league_data().xp)
func record_match(won: bool) -> int:
    var delta: int = 30 if won else -12
    cups = maxi(0,cups+delta)
    _save()
    cups_changed.emit(cups,league_name())
    return delta
func get_rewards() -> Array[Dictionary]:
    var out: Array[Dictionary] = []
    for reward in REWARDS:
        var item: Dictionary = reward.duplicate(true)
        item["unlocked"]=cups>=int(item.cups)
        item["claimed"]=claimed.has(str(item.id))
        out.append(item)
    return out
func claim(reward_id: String) -> bool:
    for reward in REWARDS:
        if str(reward.id)==reward_id and cups>=int(reward.cups) and not claimed.has(reward_id):
            claimed.append(reward_id)
            _save()
            reward_claimed.emit(reward_id)
            return true
    return false
func _load() -> void:
    if not FileAccess.file_exists(SAVE_PATH): _save(); return
    var file:=FileAccess.open(SAVE_PATH,FileAccess.READ)
    if file==null: return
    var data: Variant=JSON.parse_string(file.get_as_text())
    if data is Dictionary:
        cups=maxi(0,int(data.get("cups",0)))
        claimed.assign(data.get("claimed",[]))
func _save() -> void:
    var file:=FileAccess.open(SAVE_PATH,FileAccess.WRITE)
    if file: file.store_string(JSON.stringify({"cups":cups,"claimed":claimed}))
