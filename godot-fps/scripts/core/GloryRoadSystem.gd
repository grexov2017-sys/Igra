extends Node
signal glory_changed(cups: int, league: String)
signal reward_unlocked(reward_id: String)
const LEAGUES=[{"name":"Бронзовая","min":0,"credits":1.0,"xp":1.0},{"name":"Серебряная","min":5000,"credits":1.1,"xp":1.1},{"name":"Золотая","min":20000,"credits":1.2,"xp":1.25},{"name":"Платиновая","min":50000,"credits":1.4,"xp":1.5},{"name":"Высшая лига","min":100000,"credits":1.6,"xp":1.7}]
const REWARDS=[{"id":"gold_01","cups":500,"type":"gold","amount":20,"label":"Золотые слитки ×20"},{"id":"key_01","cups":1500,"type":"key","amount":2,"label":"Ключи кейсов ×2"},{"id":"mastery_01","cups":3000,"type":"mastery","amount":3,"label":"Очки мастерства ×3"},{"id":"case_01","cups":7500,"type":"case","amount":1,"label":"Высший кейс"},{"id":"skin_01","cups":15000,"type":"skin","amount":1,"label":"Редкий камуфляж"},{"id":"mask_01","cups":30000,"type":"mask","amount":1,"label":"Редкая маска"},{"id":"gold_02","cups":60000,"type":"gold","amount":100,"label":"Золотые слитки ×100"},{"id":"case_02","cups":100000,"type":"case","amount":3,"label":"Высшие кейсы ×3"}]
var cups := 0
var claimed: Array[String]=[]
const SAVE_PATH="user://black_tide_glory.cfg"
func _ready() -> void: _load()
func league_data() -> Dictionary:
    var result=LEAGUES[0]
    for league in LEAGUES:
        if cups>=int(league.min): result=league
    return result
func league_name() -> String: return str(league_data().name)
func credit_multiplier() -> float: return float(league_data().credits)
func xp_multiplier() -> float: return float(league_data().xp)
func record_match(won: bool) -> void:
    cups=maxi(0,cups+(25 if won else -10))
    glory_changed.emit(cups,league_name())
    _save()
func claim_reward(reward_id: String) -> bool:
    for reward in REWARDS:
        if str(reward.id) != reward_id or cups < int(reward.cups) or claimed.has(reward_id):
            continue
        var progression := get_node_or_null("/root/BlackTide/ProgressionSystem")
        var mastery := get_node_or_null("/root/BlackTide/MasterySystem")
        var store := get_node_or_null("/root/BlackTide/StoreSystem")
        var granted := false
        match str(reward.type):
            "gold":
                granted = progression != null and progression.add_currency("gold",int(reward.amount))
            "key","case":
                granted = progression != null and progression.add_currency("case_keys",int(reward.amount))
            "mastery":
                if mastery:
                    mastery.add_points(int(reward.amount))
                    granted = true
            "skin":
                granted = store != null and store.unlock_item("bt_skin_glory_01")
            "mask":
                granted = store != null and store.unlock_item("bt_mask_glory_01")
        if not granted:
            return false
        claimed.append(reward_id)
        reward_unlocked.emit(reward_id)
        _save()
        return true
    return false
func _save() -> void:
    var c=ConfigFile.new()
    c.set_value("glory","cups",cups)
    c.set_value("glory","claimed",claimed)
    c.save(SAVE_PATH)
func _load() -> void:
    var c=ConfigFile.new()
    if c.load(SAVE_PATH)==OK:
        cups=int(c.get_value("glory","cups",0))
        claimed=c.get_value("glory","claimed",[])
