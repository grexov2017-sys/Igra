extends RefCounted
const MANIFEST_PATH := "res://data/weapons_balance_manifest.json"
static var _cache: Dictionary = {}
static func _manifest() -> Dictionary:
    if _cache.is_empty():
        if not FileAccess.file_exists(MANIFEST_PATH):
            push_error("BLACK TIDE weapon balance manifest missing")
            return {}
        var parsed = JSON.parse_string(FileAccess.get_file_as_string(MANIFEST_PATH))
        if typeof(parsed) != TYPE_DICTIONARY:
            push_error("BLACK TIDE weapon balance manifest invalid")
            return {}
        _cache = parsed
    return _cache
static func all() -> Array[Dictionary]:
    var result: Array[Dictionary] = []
    for item in _manifest().get("weapons", []):
        if typeof(item) == TYPE_DICTIONARY: result.append(item.duplicate(true))
    return result
static func categories() -> Array[String]:
    return ["assault", "smg", "lmg", "shotgun", "sniper", "sidearm", "blade"]
static func get_weapon(weapon_id: String) -> Dictionary:
    for item in all():
        if str(item.get("id", "")) == weapon_id: return item
    return {}
static func count_by_category(category: String) -> int:
    var count := 0
    for item in all():
        if str(item.get("category", "")) == category: count += 1
    return count
static func attachments() -> Array[Dictionary]:
    var result: Array[Dictionary] = []
    for item in _manifest().get("attachments", []):
        if typeof(item) == TYPE_DICTIONARY: result.append(item.duplicate(true))
    return result
