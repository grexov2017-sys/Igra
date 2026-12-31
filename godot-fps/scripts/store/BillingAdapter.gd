extends RefCounted
class_name BlackTideBillingAdapter

const Native = preload("res://scripts/store/NativeBillingAdapter.gd")
const Sandbox = preload("res://scripts/store/SandboxBillingProvider.gd")

var provider: RefCounted
var is_sandbox := false
var platform_name := "Sandbox"

func configure_native(platform: String, singleton: Object, application_id: String = "") -> bool:
    var native := Native.new()
    if not native.configure(platform,singleton,application_id):
        return false
    provider = native
    platform_name = platform
    is_sandbox = false
    return true

func configure_sandbox() -> void:
    provider = Sandbox.new()
    platform_name = "Debug Sandbox"
    is_sandbox = true

func load_catalog(skus: Array[String]) -> Array[Dictionary]:
    if provider == null or not provider.has_method("load_catalog"):
        return []
    return provider.call("load_catalog",skus)

func purchase(sku: String, currency: String = "GOLD") -> Dictionary:
    if provider == null or not provider.has_method("purchase"):
        return {"ok":false,"reason":"billing_provider_unavailable"}
    var result: Variant = await provider.call("purchase",sku,currency)
    if result is Dictionary:
        result["sandbox"] = is_sandbox
        if bool(result.get("ok",false)) and bool(result.get("verified",false)):
            result["wallet_transaction_id"] = str(result.get("purchase_id",sku))
        return result
    return {"ok":false,"reason":"invalid_billing_provider_response"}


func consume_verified_purchase(purchase_token: String) -> Dictionary:
    if provider == null or not provider.has_method("consume_verified_purchase"):
        return {"ok":false,"reason":"consume_not_supported"}
    var result: Variant = await provider.call("consume_verified_purchase",purchase_token)
    return result if result is Dictionary else {"ok":false,"reason":"invalid_consume_response"}

func restore_purchases() -> Dictionary:
    if provider == null or not provider.has_method("restore_purchases"):
        return {"ok":false,"purchases":[],"reason":"restore_unavailable"}
    var result: Variant = await provider.call("restore_purchases")
    return result if result is Dictionary else {"ok":false,"purchases":[]}

func request_push_permission() -> bool:
    return provider != null and provider.has_method("request_push_permission") and bool(provider.call("request_push_permission"))
