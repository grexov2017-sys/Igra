extends RefCounted
class_name IAuthProvider
func sign_in_guest() -> Dictionary:
    push_error("Implement sign_in_guest")
    return {}
func load_progress() -> Dictionary:
    push_error("Implement load_progress")
    return {}
func save_progress(_data: Dictionary) -> bool:
    push_error("Implement save_progress")
    return false
