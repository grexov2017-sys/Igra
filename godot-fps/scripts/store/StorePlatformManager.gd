extends Node
class_name BlackTideStorePlatformManager

signal provider_selected(provider_name: String, sandbox: bool)
signal purchase_result(result: Dictionary)

const BillingAdapter = preload("res://scripts/store/BillingAdapter.gd")
const PRODUCT_IDS: Array[String] = ["gold_100","gold_550","gold_1200","gold_3000"]

enum Platform { RUSTORE, GOOGLE_PLAY, APPGALLERY, SAMSUNG, WEB }
var platform := Platform.RUSTORE
var adapter: RefCounted
var sandbox := true
var plugin_singleton_name := ""
var verify_http: HTTPRequest
var verify_url := ""
var verify_key := ""
var verify_token := ""
const PENDING_GOOGLE_CONSUMPTION_PATH := "user://bt_pending_google_consumption.json"
var pending_google_consumption: Array[String] = []
var google_consumption_retry_timer: Timer
var google_consumption_retry_running := false

func _ready() -> void:
    platform = _detect_platform()
    _select_provider()
    _load_pending_google_consumption()
    if not pending_google_consumption.is_empty():
        _ensure_google_consumption_retry_timer()
        call_deferred("_retry_pending_google_consumption")

func _detect_platform() -> int:
    var hint := OS.get_environment("BLACK_TIDE_STORE").to_lower()
    match hint:
        "rustore": return Platform.RUSTORE
        "google_play": return Platform.GOOGLE_PLAY
        "appgallery": return Platform.APPGALLERY
        "samsung": return Platform.SAMSUNG
        "web": return Platform.WEB
    if Engine.has_singleton("RuStoreBillingClient"):
        return Platform.RUSTORE
    if Engine.has_singleton("GodotGooglePlayBilling"):
        return Platform.GOOGLE_PLAY
    if Engine.has_singleton("HMSInAppPurchases"):
        return Platform.APPGALLERY
    return Platform.RUSTORE

func platform_name() -> String:
    return ["RuStore","Google Play","AppGallery","Galaxy Store","Web"][platform]

func _select_provider() -> void:
    var singleton_name := ""
    match platform:
        Platform.RUSTORE: singleton_name = "RuStoreBillingClient"
        Platform.GOOGLE_PLAY: singleton_name = "GodotGooglePlayBilling"
        Platform.APPGALLERY: singleton_name = "HMSInAppPurchases"
        _: singleton_name = ""
    plugin_singleton_name = singleton_name
    if not singleton_name.is_empty() and Engine.has_singleton(singleton_name):
        var bridge := BillingAdapter.new()
        var application_id := OS.get_environment("RUSTORE_CONSOLE_APPLICATION_ID")
        if bridge.configure_native(platform_name(),Engine.get_singleton(singleton_name),application_id):
            adapter = bridge
            sandbox = false
            bridge.load_catalog(PRODUCT_IDS)
            provider_selected.emit(platform_name(),false)
            return
    if OS.has_feature("editor") or OS.is_debug_build():
        var bridge := BillingAdapter.new()
        bridge.configure_sandbox()
        adapter = bridge
        sandbox = true
        provider_selected.emit(platform_name(),true)
        return
    adapter = null
    sandbox = false
    provider_selected.emit(platform_name(),false)
    push_warning("BLACK TIDE native billing plugin is not installed for "+platform_name())

func configure_adapter(candidate: RefCounted) -> bool:
    if candidate == null or not candidate.has_method("purchase"):
        _select_provider()
        return false
    adapter = candidate
    sandbox = bool(candidate.get("is_sandbox")) if candidate is Object else false
    if platform == Platform.GOOGLE_PLAY and not pending_google_consumption.is_empty():
        _ensure_google_consumption_retry_timer()
        call_deferred("_retry_pending_google_consumption")
    return true

func purchase(sku: String, currency: String = "GOLD") -> Dictionary:
    if adapter == null:
        return {"ok":false,"reason":"native_store_sdk_not_installed","platform":platform_name()}
    var result: Variant = await adapter.call("purchase",sku,currency)
    var normalized: Dictionary = result if result is Dictionary else {"ok":false,"reason":"invalid_provider_response"}
    normalized["sandbox"] = sandbox
    if not sandbox and normalized.get("ok",false):
        normalized["verification_required"] = true
        normalized["verified"] = false
    purchase_result.emit(normalized)
    return normalized

func restore_purchases() -> Dictionary:
    if adapter == null or not adapter.has_method("restore_purchases"):
        return {"ok":false,"purchases":[],"reason":"provider_unavailable"}
    var result: Variant = await adapter.call("restore_purchases")
    return result if result is Dictionary else {"ok":false,"purchases":[]}

func capability_report() -> Dictionary:
    return {"platform":platform_name(),"sandbox_billing":sandbox,"native_singleton":plugin_singleton_name,"native_plugin_present":Engine.has_singleton(plugin_singleton_name) if not plugin_singleton_name.is_empty() else false,"production_signing_required":true,"server_purchase_verification":"required"}


func _load_pending_google_consumption() -> void:
    if not FileAccess.file_exists(PENDING_GOOGLE_CONSUMPTION_PATH):
        return
    var parsed: Variant = JSON.parse_string(FileAccess.get_file_as_string(PENDING_GOOGLE_CONSUMPTION_PATH))
    if parsed is Array:
        for token in parsed:
            var value := str(token)
            if not value.is_empty() and not pending_google_consumption.has(value):
                pending_google_consumption.append(value)

func _save_pending_google_consumption() -> void:
    var file := FileAccess.open(PENDING_GOOGLE_CONSUMPTION_PATH,FileAccess.WRITE)
    if file != null:
        file.store_string(JSON.stringify(pending_google_consumption))

func _ensure_google_consumption_retry_timer() -> void:
    if platform != Platform.GOOGLE_PLAY or adapter == null or not adapter.has_method("consume_verified_purchase"):
        return
    if google_consumption_retry_timer == null:
        google_consumption_retry_timer = Timer.new()
        google_consumption_retry_timer.name = "GooglePlayConsumptionRetryTimer"
        google_consumption_retry_timer.wait_time = 10.0
        google_consumption_retry_timer.one_shot = false
        add_child(google_consumption_retry_timer)
        google_consumption_retry_timer.timeout.connect(_retry_pending_google_consumption)
    google_consumption_retry_timer.start()

func _queue_google_consumption(purchase_token: String) -> void:
    if purchase_token.is_empty():
        return
    if not pending_google_consumption.has(purchase_token):
        pending_google_consumption.append(purchase_token)
    _save_pending_google_consumption()
    _ensure_google_consumption_retry_timer()
    call_deferred("_retry_pending_google_consumption")

func _retry_pending_google_consumption() -> void:
    if google_consumption_retry_running or pending_google_consumption.is_empty():
        return
    if platform != Platform.GOOGLE_PLAY or adapter == null or not adapter.has_method("consume_verified_purchase"):
        if google_consumption_retry_timer != null:
            google_consumption_retry_timer.stop()
        return
    google_consumption_retry_running = true
    await get_tree().create_timer(3.0).timeout
    var remaining: Array[String] = []
    for token in pending_google_consumption:
        var result: Dictionary = await adapter.call("consume_verified_purchase",token)
        if not bool(result.get("ok",false)):
            remaining.append(token)
    pending_google_consumption = remaining
    _save_pending_google_consumption()
    google_consumption_retry_running = false
    if pending_google_consumption.is_empty() and google_consumption_retry_timer != null:
        google_consumption_retry_timer.stop()

func configure_verification(project_url: String, publishable_key: String, access_token: String) -> void:
    verify_url = project_url.trim_suffix("/")
    verify_key = publishable_key
    verify_token = access_token
    if verify_http == null:
        verify_http = HTTPRequest.new()
        add_child(verify_http)

func verify_purchase(purchase: Dictionary) -> Dictionary:
    if sandbox:
        return {"ok":true,"verified":true,"sandbox":true,"gold":int(purchase.get("gold",0))}
    if verify_http == null or verify_token.is_empty():
        return {"ok":false,"verified":false,"reason":"server_verification_not_configured"}
    var body := {"platform":platform_name(),"purchase_id":str(purchase.get("purchase_id","")),"purchase_token":str(purchase.get("purchase_token","")),"invoice_id":str(purchase.get("invoice_id","")),"purchase_uuid":str(purchase.get("purchase_uuid","")),"product_id":str(purchase.get("sku","")),"receipt":purchase.get("raw",{})}
    var headers := PackedStringArray(["apikey: "+verify_key,"Authorization: Bearer "+verify_token,"Content-Type: application/json"])
    var error_code := verify_http.request(verify_url+"/functions/v1/verify-store-purchase",headers,HTTPClient.METHOD_POST,JSON.stringify(body))
    if error_code != OK:
        return {"ok":false,"verified":false,"reason":"verification_request_failed"}
    var response: Array = await verify_http.request_completed
    if response[1] < 200 or response[1] >= 300:
        return {"ok":false,"verified":false,"reason":"verification_http_"+str(response[1])}
    var parsed: Variant = JSON.parse_string(response[3].get_string_from_utf8())
    if parsed is Dictionary and bool(parsed.get("verified",false)):
        if platform == Platform.GOOGLE_PLAY:
            var purchase_token := str(purchase.get("purchase_token",""))
            if purchase_token.is_empty():
                parsed["consumed"] = false
                parsed["consume_retry_required"] = true
                parsed["consume_reason"] = "google_purchase_token_missing"
            elif adapter != null and adapter.has_method("consume_verified_purchase"):
                var consume_result: Dictionary = await adapter.call("consume_verified_purchase",purchase_token)
                parsed["consumed"] = bool(consume_result.get("ok",false))
                if bool(parsed["consumed"]):
                    pending_google_consumption.erase(purchase_token)
                    _save_pending_google_consumption()
                    if pending_google_consumption.is_empty() and google_consumption_retry_timer != null:
                        google_consumption_retry_timer.stop()
                else:
                    _queue_google_consumption(purchase_token)
                    parsed["consume_retry_required"] = true
                    parsed["consume_reason"] = str(consume_result.get("reason","google_consume_failed"))
            else:
                _queue_google_consumption(purchase_token)
                parsed["consumed"] = false
                parsed["consume_retry_required"] = true
                parsed["consume_reason"] = "google_consume_adapter_unavailable"
        return parsed
    return {"ok":false,"verified":false,"reason":"receipt_not_verified"}
