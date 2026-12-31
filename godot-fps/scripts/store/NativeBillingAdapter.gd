extends RefCounted
class_name BlackTideNativeBillingAdapter

var plugin: Object
var platform_name := ""
var console_application_id := ""
var product_cache: Array[Dictionary] = []
var last_error := ""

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
            if plugin.has_method("startConnection"):
                plugin.call("startConnection")
            elif plugin.has_method("start_connection"):
                plugin.call("start_connection")
            elif plugin.has_method("initialize"):
                plugin.call("initialize")
            else:
                last_error = "google_billing_init_method_missing"
                return false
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
    elif platform_name == "Google Play" and plugin.has_method("querySkuDetails"):
        raw = plugin.call("querySkuDetails",skus)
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
    var response: Variant = null
    if platform_name == "RuStore":
        if plugin.has_method("purchaseProduct"):
            response = plugin.call("purchaseProduct",sku)
        elif plugin.has_method("purchase"):
            response = plugin.call("purchase",sku)
    elif platform_name == "Google Play":
        if plugin.has_method("purchase"):
            response = plugin.call("purchase",sku)
        elif plugin.has_method("launchBillingFlow"):
            response = plugin.call("launchBillingFlow",sku)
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
    var raw: Variant = null
    if plugin.has_method("getPurchases"):
        raw = plugin.call("getPurchases")
    elif plugin.has_method("queryPurchases"):
        raw = plugin.call("queryPurchases")
    elif plugin.has_method("obtainOwnedPurchases"):
        raw = plugin.call("obtainOwnedPurchases")
    return {"ok":raw is Array,"purchases":raw if raw is Array else [],"platform":platform_name}

func request_push_permission() -> bool:
    if plugin == null:
        return false
    if plugin.has_method("requestPushPermission"):
        return bool(plugin.call("requestPushPermission"))
    return false
