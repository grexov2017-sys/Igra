extends IAuthProvider
class_name BlackTideLocalAuth
const PATH="user://black_tide_save.json"
func sign_in_guest() -> Dictionary:
    return {"user_id":"local-guest","provider":"local"}
func load_progress() -> Dictionary:
    if not FileAccess.file_exists(PATH): return {}
    var f=FileAccess.open(PATH,FileAccess.READ)
    var parsed: Variant=JSON.parse_string(f.get_as_text())
    return parsed if parsed is Dictionary else {}
func save_progress(data: Dictionary) -> bool:
    var f=FileAccess.open(PATH,FileAccess.WRITE)
    if f==null: return false
    f.store_string(JSON.stringify(data))
    return true
