extends Node
class_name BlackTideClanSystem
signal clan_changed(clan: Dictionary)
var clan := {}
var leaderboard: Array[Dictionary] = []
const SAVE_PATH := "user://black_tide_clans.json"
func _ready() -> void:
    load_local()
func create_clan(tag: String, emblem: String, founder: String) -> bool:
    var clean := tag.strip_edges().to_upper()
    if clean.length() < 2 or clean.length() > 5 or not clean.is_valid_identifier():
        return false
    clan = {"tag":clean,"emblem":emblem,"members":[{"id":founder,"role":"leader","cups":0}],"cups":0}
    save_local()
    clan_changed.emit(clan.duplicate(true))
    return true
func invite_member(uid: String) -> bool:
    if clan.is_empty() or uid.is_empty() or clan.members.size() >= 50: return false
    for member in clan.members:
        if member.id == uid: return false
    clan.members.append({"id":uid,"role":"fighter","cups":0})
    save_local()
    clan_changed.emit(clan.duplicate(true))
    return true
func add_cups(uid: String, amount: int) -> void:
    if clan.is_empty(): return
    clan.cups = int(clan.cups) + maxi(0,amount)
    for member in clan.members:
        if member.id == uid: member.cups = int(member.cups)+maxi(0,amount)
    save_local()
    clan_changed.emit(clan.duplicate(true))
func set_global_leaderboard(rows: Array[Dictionary]) -> void:
    leaderboard = rows.duplicate(true)
    leaderboard.sort_custom(func(a,b): return int(a.get("cups",0)) > int(b.get("cups",0)))
func save_local() -> void:
    var f := FileAccess.open(SAVE_PATH,FileAccess.WRITE)
    if f: f.store_string(JSON.stringify({"clan":clan,"leaderboard":leaderboard}))
func load_local() -> void:
    if not FileAccess.file_exists(SAVE_PATH): return
    var parsed: Variant = JSON.parse_string(FileAccess.get_file_as_string(SAVE_PATH))
    if parsed is Dictionary:
        clan = parsed.get("clan",{})
        leaderboard = parsed.get("leaderboard",[])
