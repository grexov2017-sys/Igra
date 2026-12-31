extends RefCounted
class_name BlackTideNativeBillingAdapter

var plugin: Object
var platform_name := ""
var console_application_id := ""
var product_cache: Array[Dictionary] = []
var last_error := ""
var google_client: Variant
var google_connected := false
var google_products_ready := false
var google_pending_skus := PackedStringArray()
var google_pending_sku := ""
signal google_products_loaded(response: Dictionary)
signal google_purchase_completed(result: Dictionary)
signal google_purchases_loaded(response: Dictionary)
signal google_consume_completed(response: Dictionary)

func configure(platform: String, singleton: Object, application_id: String = "") -> bool:
    platform_name = platform
    plugin = singleton
    console_application_id = application_id
    if plugin == null:
        last_error = "native_plugin_missing"
        return false
    match platform_name:
        "RuStore":
            if plugin.has_method("init"):
                plugin.call("init",console_application_id)
            elif plugin.has_method("initialize"):
                plugin.call("initialize",console_application_id)
            else:
                last_error = "rustore_init_method_missing"
                return false
        "Google Play":
            var billing_script: Script = load("res://addons/GodotGooglePlayBilling/export_scripts/BillingClient.gd")
            if billing_script == null:
                last_error = "google_billing_client_script_missing"
                return false
            google_client = billing_script.new() as Node
            if google_client == null:
                last_error = "google_billing_client_create_failed"
                return false
            var tree := Engine.get_main_loop() as SceneTree
            if tree != null and google_client.get_parent() == null:
                tree.root.add_child(google_client)
            google_client.connected.connect(_on_google_connected)
            google_client.connect_error.connect(_on_google_connect_error)
            google_client.disconnected.connect(_on_google_disconnected)
            google_client.query_product_details_response.connect(_on_google_products_response)
            google_client.query_purchases_response.connect(_on_google_purchases_response)
            google_client.on_purchase_updated.connect(_on_google_purchase_updated)
            google_client.consume_purchase_response.connect(_on_google_consume_response)
            google_client.start_connection()
        "AppGallery":
            if plugin.has_method("startConnection"):
                plugin.call("startConnection")
            elif plugin.has_method("initialize"):
                plugin.call("initialize")
            else:
                last_error = "hms_iap_init_method_missing"
                return false
    return true

func load_catalog(skus: Array[String]) -> Array[Dictionary]:
    product_cache.clear()
    if plugin == null:
        return product_cache
    var raw: Variant = null
    if platform_name == "RuStore" and plugin.has_method("getProducts"):
        raw = plugin.call("getProducts",skus)
    elif platform_name == "Google Play" and google_client != null:
        google_pending_skus = PackedStringArray(skus)
        if google_connected:
            google_client.query_product_details(google_pending_skus,0)
        return product_cache.duplicate(true)
    elif platform_name == "AppGallery" and plugin.has_method("obtainProductInfo"):
        raw = plugin.call("obtainProductInfo",skus)
    if raw is Array:
        for product in raw:
            if product is Dictionary:
                product_cache.append(product)
    return product_cache.duplicate(true)

func purchase(sku: String, currency: String = "GOLD") -> Dictionary:
    if plugin == null:
        return {"ok":false,"reason":"native_plugin_missing","platform":platform_name}
    if platform_name == "Google Play":
        return await _purchase_google_play(sku,currency)
    var response: Variant = null
    if platform_name == "RuStore":
        if plugin.has_method("purchaseProduct"):
            response = plugin.call("purchaseProduct",sku)
        elif plugin.has_method("purchase"):
            response = plugin.call("purchase",sku)
    elif platform_name == "AppGallery":
        if plugin.has_method("createPurchaseIntent"):
            response = plugin.call("createPurchaseIntent",sku)
        elif plugin.has_method("purchase"):
            response = plugin.call("purchase",sku)
    if response is Dictionary:
        var purchase_id := str(response.get("invoiceId",response.get("purchaseToken",response.get("purchaseId",response.get("purchase_id",response.get("orderId",""))))))
        var purchase_token := str(response.get("purchaseToken",""))
        if platform_name == "AppGallery":
            var in_app_data: Variant = response.get("inAppPurchaseData",response.get("purchaseData",""))
            var parsed_purchase: Variant = in_app_data if in_app_data is Dictionary else JSON.parse_string(str(in_app_data))
            if parsed_purchase is Dictionary:
                purchase_id = str(parsed_purchase.get("orderId",purchase_id))
                purchase_token = str(parsed_purchase.get("purchaseToken",purchase_token))
        if purchase_id.is_empty() or (platform_name == "AppGallery" and purchase_token.is_empty()):
            return {"ok":false,"reason":"missing_purchase_id_or_token","platform":platform_name}
        return {"ok":true,"verified":false,"verification_required":true,"purchase_id":purchase_id,"purchase_token":purchase_token,"invoice_id":str(response.get("invoiceId","")),"purchase_uuid":str(response.get("purchaseId","")),"sku":sku,"currency":currency,"platform":platform_name,"raw":response}
    return {"ok":false,"reason":"native_purchase_failed_or_async_callback_required","platform":platform_name}

func restore_purchases() -> Dictionary:
    if plugin == null:
        return {"ok":false,"purchases":[]}
    if platform_name == "Google Play":
        if google_client == null or not google_client.is_ready():
            return {"ok":false,"purchases":[],"reason":"billing_not_ready"}
        google_client.query_purchases(0)
        var google_response: Dictionary = await google_purchases_loaded
        var google_ok := int(google_response.get("response_code",-1)) == 0
        return {"ok":google_ok,"purchases":google_response.get("purchases",[]),"platform":platform_name,"reason":"" if google_ok else str(google_response.get("debug_message","query_failed"))}
    var raw: Variant = null
    if plugin.has_method("getPurchases"):
        raw = plugin.call("getPurchases")
    elif plugin.has_method("queryPurchases"):
        raw = plugin.call("queryPurchases")
    elif plugin.has_method("obtainOwnedPurchases"):
        raw = plugin.call("obtainOwnedPurchases")
    return {"ok":raw is Array,"purchases":raw if raw is Array else [],"platform":platform_name}


func _purchase_google_play(sku: String, currency: String) -> Dictionary:
    if google_client == null or not google_client.is_ready():
        return {"ok":false,"reason":"google_billing_not_ready","platform":platform_name}
    if not google_products_ready:
        google_pending_skus = PackedStringArray([sku])
        google_client.query_product_details(google_pending_skus,0)
        var product_response: Dictionary = await google_products_loaded
        if int(product_response.get("response_code",-1)) != 0:
            return {"ok":false,"reason":"google_product_query_failed","details":product_response,"platform":platform_name}
    var available := false
    for product in product_cache:
        if str(product.get("product_id",product.get("productId",""))) == sku:
            available = true
            break
    if not available:
        return {"ok":false,"reason":"google_product_not_available","platform":platform_name}
    google_pending_sku = sku
    var launch: Variant = google_client.purchase(sku)
    if not (launch is Dictionary) or int(launch.get("response_code",-1)) != 0:
        google_pending_sku = ""
        return {"ok":false,"reason":"google_billing_flow_not_started","details":launch,"platform":platform_name}
    var result: Dictionary = await google_purchase_completed
    google_pending_sku = ""
    if not bool(result.get("ok",false)):
        return result
    result["currency"] = currency
    return result

func consume_verified_purchase(purchase_token: String) -> Dictionary:
    if platform_name != "Google Play":
        return {"ok":true,"not_required":true}
    if google_client == null or purchase_token.is_empty():
        return {"ok":false,"reason":"google_purchase_token_missing"}
    if not google_client.is_ready():
        return {"ok":false,"reason":"google_billing_not_ready"}
    google_client.consume_purchase(purchase_token)
    var response: Dictionary = await google_consume_completed
    var response_code := int(response.get("response_code",-1))
    var success := response_code == 0 or response_code == 8
    return {"ok":success,"response":response}

func _on_google_connected() -> void:
    google_connected = true
    if google_client != null and not google_pending_skus.is_empty():
        google_client.query_product_details(google_pending_skus,0)

func _on_google_disconnected() -> void:
    google_connected = false
    google_products_ready = false
    last_error = "google_billing_disconnected"

func _on_google_connect_error(response_code: int, debug_message: String) -> void:
    google_connected = false
    last_error = "google_billing_connect_%d:%s" % [response_code,debug_message]

func _on_google_products_response(response: Dictionary) -> void:
    google_products_ready = int(response.get("response_code",-1)) == 0
    product_cache.clear()
    if google_products_ready:
        for product in response.get("product_details",[]):
            if product is Dictionary:
                product_cache.append(product)
    google_products_loaded.emit(response)

func _on_google_purchases_response(response: Dictionary) -> void:
    google_purchases_loaded.emit(response)

func _on_google_purchase_updated(response: Dictionary) -> void:
    if int(response.get("response_code",-1)) != 0:
        if not google_pending_sku.is_empty():
            google_purchase_completed.emit({"ok":false,"reason":"google_purchase_response_%d" % int(response.get("response_code",-1)),"details":response,"platform":platform_name})
        return
    for purchase_data in response.get("purchases",[]):
        if not (purchase_data is Dictionary):
            continue
        var product_ids: Variant = purchase_data.get("product_ids",[])
        if not google_pending_sku.is_empty() and not product_ids.has(google_pending_sku):
            continue
        var state := int(purchase_data.get("purchase_state",0))
        if state == 2:
            google_purchase_completed.emit({"ok":false,"reason":"purchase_pending","platform":platform_name,"raw":purchase_data})
            return
        if state != 1:
            continue
        var token := str(purchase_data.get("purchase_token",""))
        if token.is_empty():
            google_purchase_completed.emit({"ok":false,"reason":"google_purchase_token_missing","platform":platform_name})
            return
        google_purchase_completed.emit({
            "ok":true,"verified":false,"verification_required":true,
            "purchase_id":token,"purchase_token":token,
            "invoice_id":str(purchase_data.get("order_id","")),
            "purchase_uuid":"","sku":google_pending_sku,
            "currency":"GOLD","platform":platform_name,"raw":purchase_data
        })
        return
    if not google_pending_sku.is_empty():
        google_purchase_completed.emit({"ok":false,"reason":"google_purchase_result_missing","platform":platform_name,"raw":response})

func _on_google_consume_response(response: Dictionary) -> void:
    google_consume_completed.emit(response)

func request_push_permission() -> bool:
    if plugin == null:
        return false
    if plugin.has_method("requestPushPermission"):
        return bool(plugin.call("requestPushPermission"))
    return false
