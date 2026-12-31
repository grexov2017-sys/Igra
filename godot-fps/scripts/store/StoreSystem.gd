extends Node
class_name BlackTideStore
const Local=preload("res://scripts/store/LocalAuthProvider.gd")
const Billing=preload("res://scripts/store/MockBillingProvider.gd")
const Economy=preload("res://scripts/core/EconomyBalance.gd")
var case_rng := RandomNumberGenerator.new()
var credits=1200
var gold=50
var owned=["bt04_carbine"]
var pending_purchases: Dictionary = {}
const PENDING_PURCHASES_PATH := "user://bt_pending_purchases.json"
var auth: RefCounted
var billing: RefCounted
func _ready() -> void:
    case_rng.randomize()
    auth=Local.new()
    billing=Billing.new()
    var save: Dictionary=auth.load_progress()
    credits=int(save.get("credits",credits))
    gold=int(save.get("gold",gold))
    owned.assign(save.get("owned",owned))
    _load_pending_purchases()
    _pull_authoritative_wallet()
    var state := _wallet_state()
    if state != null and state.has_signal("wallet_transaction_completed"):
        var callback := Callable(self, "_on_wallet_transaction_completed")
        if not state.is_connected("wallet_transaction_completed", callback):
            state.connect("wallet_transaction_completed", callback)
func purchase(item: String,cost: int) -> bool:
    _pull_authoritative_wallet()
    if cost<0 or cost>credits or owned.has(item): return false
    var state := _wallet_state()
    if state == null or not state.has_method("apply_wallet_delta"):
        return false
    if pending_purchases.values().has(item):
        return false
    var tx_id := str(state.apply_wallet_delta("credits",-cost,"store_purchase",item))
    if tx_id.is_empty():
        return false
    pending_purchases[tx_id] = item
    _save_pending_purchases()
    return true
const GOLD_PACKS := {"gold_100":100,"gold_550":550,"gold_1200":1200,"gold_3000":3000}

func buy_gold_demo(sku: String) -> Dictionary:
    var platform_manager := get_node_or_null("../StorePlatformManager")
    var result: Dictionary
    if platform_manager and platform_manager.has_method("purchase"):
        result = await platform_manager.call("purchase",sku,"GOLD")
        if result.get("ok",false) and not bool(result.get("verified",false)):
            result = await platform_manager.verify_purchase(result)
    else:
        result = billing.purchase_gold(sku)
    if result.get("ok",false) and bool(result.get("verified",false)):
        var state := _wallet_state()
        if state == null:
            result["ok"] = false
            result["reason"] = "wallet_state_unavailable"
            return result
        if bool(result.get("sandbox",false)):
            state.call("apply_authoritative_wallet",{"ok":true,"credits":int(state.get("credits")),"gold":int(state.get("gold"))+int(result.get("gold",GOLD_PACKS.get(sku,0)))})
        else:
            var wallet: Dictionary = result.get("wallet",{})
            if wallet.is_empty() or not state.has_method("apply_authoritative_wallet"):
                result["ok"] = false
                result["reason"] = "atomic_server_wallet_unavailable"
                return result
            state.call("apply_authoritative_wallet",wallet)
            _pull_authoritative_wallet()
        save_local()
    elif result.get("ok",false):
        result["reason"] = "purchase_pending_server_verification"
    return result
func _load_pending_purchases() -> void:
    if not FileAccess.file_exists(PENDING_PURCHASES_PATH):
        return
    var parsed: Variant = JSON.parse_string(FileAccess.get_file_as_string(PENDING_PURCHASES_PATH))
    if parsed is Dictionary:
        pending_purchases = parsed

func _save_pending_purchases() -> void:
    var file := FileAccess.open(PENDING_PURCHASES_PATH, FileAccess.WRITE)
    if file:
        file.store_string(JSON.stringify(pending_purchases))

func _on_wallet_transaction_completed(tx_id: String, success: bool, _result: Dictionary) -> void:
    if not pending_purchases.has(tx_id):
        return
    var item := str(pending_purchases[tx_id])
    pending_purchases.erase(tx_id)
    _save_pending_purchases()
    if success and not owned.has(item):
        owned.append(item)
        save_local()

func unlock_item(item_id: String) -> bool:
    var clean_id := item_id.strip_edges()
    if clean_id.is_empty() or owned.has(clean_id):
        return false
    owned.append(clean_id)
    save_local()
    return true

func save_local() -> void:
    _pull_authoritative_wallet()
    auth.save_progress({"owned":owned})
    _sync_progression_wallet()

func _wallet_state() -> Node:
    return get_node_or_null("/root/BlackTideGameState")

func _pull_authoritative_wallet() -> void:
    var state := _wallet_state()
    if state == null:
        return
    credits = int(state.get("credits"))
    gold = int(state.get("gold"))

func _sync_progression_wallet() -> void:
    var progression := get_node_or_null("../ProgressionSystem")
    if progression == null:
        return
    var wallet: Dictionary = progression.get("wallet")
    wallet["credits"] = int(credits)
    wallet["gold"] = int(gold)
    progression.set("wallet",wallet)
    if progression.has_method("save_progress"):
        progression.call("save_progress")

func open_case(_cost: int = 500) -> Dictionary:
    return {"ok":false,"reason":"server_atomic_case_reward_not_configured"}
