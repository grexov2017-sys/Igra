extends RefCounted
class_name IStorePlatformAdapter
func purchase(_sku: String, _currency: String = "GOLD") -> Dictionary:
    return {"ok":false,"reason":"not_implemented"}
func restore_purchases() -> Dictionary:
    return {"ok":false,"reason":"not_implemented"}
func request_push_permission() -> bool:
    return false
