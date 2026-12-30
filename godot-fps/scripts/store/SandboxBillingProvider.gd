extends RefCounted
class_name SandboxBillingProvider
var balance_gold := 0
func purchase(sku: String, currency: String = "GOLD") -> Dictionary:
    return {"ok":false,"sandbox":true,"sku":sku,"currency":currency,"reason":"native_store_sdk_not_configured"}
func restore_purchases() -> Dictionary:
    return {"ok":true,"sandbox":true,"purchases":[]}
func request_push_permission() -> bool:
    return false
