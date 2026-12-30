extends Node
class_name BlackTideStorePlatformManager
signal provider_selected(provider_name: String, sandbox: bool)
enum Platform { RUSTORE, GOOGLE_PLAY, APPGALLERY, SAMSUNG, WEB }
var platform := Platform.RUSTORE
var adapter: Object
var sandbox := true
func _ready() -> void:
    platform = _detect_platform()
    adapter = SandboxBillingProvider.new()
    sandbox = true
    provider_selected.emit(platform_name(),true)
func _detect_platform() -> int:
    var hint := OS.get_environment("BLACK_TIDE_STORE").to_lower()
    match hint:
        "google_play": return Platform.GOOGLE_PLAY
        "appgallery": return Platform.APPGALLERY
        "samsung": return Platform.SAMSUNG
        "web": return Platform.WEB
        _: return Platform.RUSTORE
func platform_name() -> String:
    return ["RuStore","Google Play","AppGallery","Galaxy Store","Web"][platform]
func configure_adapter(candidate: Object) -> bool:
    if candidate == null or not candidate.has_method("purchase"):
        adapter = SandboxBillingProvider.new()
        sandbox = true
        return false
    adapter = candidate
    sandbox = false
    return true
func purchase(sku: String, currency: String = "GOLD") -> Dictionary:
    if adapter == null or not adapter.has_method("purchase"):
        adapter = SandboxBillingProvider.new()
        sandbox = true
    var result: Variant = adapter.call("purchase",sku,currency)
    return result if result is Dictionary else {"ok":false,"reason":"invalid_provider_response","sandbox":sandbox}
func capability_report() -> Dictionary:
    return {"platform":platform_name(),"sandbox_billing":sandbox,"native_store_sdk":"not bundled","push_sdk":"not bundled","production_signing_required":true}
