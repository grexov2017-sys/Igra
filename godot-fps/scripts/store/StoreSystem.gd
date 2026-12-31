extends Node
class_name BlackTideStore
const Local=preload("res://scripts/store/LocalAuthProvider.gd")
const Billing=preload("res://scripts/store/MockBillingProvider.gd")
const Economy=preload("res://scripts/core/EconomyBalance.gd")
var case_rng := RandomNumberGenerator.new()
var credits=1200
var gold=50
var owned=["bt04_carbine"]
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
    _pull_authoritative_wallet()
func purchase(item: String,cost: int) -> bool:
    _pull_authoritative_wallet()
    if cost<0 or cost>credits or owned.has(item): return false
    var state := _wallet_state()
    if state == null or not state.has_method("apply_wallet_delta"):
        return false
    var tx_id := str(state.apply_wallet_delta("credits",-cost,"store_purchase",item))
    if tx_id.is_empty():
        return false
    owned.append(item)
    _pull_authoritative_wallet()
    save_local()
    return true
const GOLD_PACKS := {"gold_100":100,"gold_550":550,"gold_1200":1200,"gold_3000":3000}

func buy_gold_demo(sku: String) -> Dictionary:
    var platform_manager := get_node_or_null("../StorePlatformManager")
    var result: Dictionary
    if platform_manager and platform_manager.has_method("purchase"):
        result = platform_manager.call("purchase",sku,"GOLD")
        if result.get("ok",false) and not bool(result.get("verified",false)):
            result = await platform_manager.verify_purchase(result)
    else:
        result = billing.purchase_gold(sku)
    if result.get("ok",false) and bool(result.get("verified",false)):
        var state := _wallet_state()
        if state == null or not state.has_method("apply_wallet_delta"):
            result["ok"] = false
            result["reason"] = "server_wallet_unavailable"
            return result
        var tx_id := str(state.apply_wallet_delta("gold",int(result.get("gold",GOLD_PACKS.get(sku,0))),"verified_iap",str(result.get("purchase_id",sku))))
        if tx_id.is_empty():
            result["ok"] = false
            result["reason"] = "wallet_transaction_rejected"
            return result
        _pull_authoritative_wallet()
        save_local()
    elif result.get("ok",false):
        result["reason"] = "purchase_pending_server_verification"
    return result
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

func open_case(cost: int = 500) -> Dictionary:
    _pull_authoritative_wallet()
    if cost < 0 or credits < cost:
        return {"ok":false,"reason":"insufficient_credits"}
    var state := _wallet_state()
    if state == null or not state.has_method("apply_wallet_delta"):
        return {"ok":false,"reason":"server_wallet_unavailable"}
    var case_tx := str(state.apply_wallet_delta("credits",-cost,"case_purchase","case:"+str(Time.get_unix_time_from_system())+":"+str(Time.get_ticks_usec())))
    if case_tx.is_empty():
        return {"ok":false,"reason":"wallet_transaction_rejected"}
    var rarity: String = Economy.roll_case(case_rng)
    var reward: Dictionary = {"rarity":rarity,"credits":0,"gold":0}
    match rarity:
        "common": reward.credits = 150
        "rare": reward.credits = 350
        "epic": reward.gold = 8
        "legendary": reward.gold = 20
        "mythic": reward.gold = 75
    if int(reward.credits) > 0:
        state.apply_wallet_delta("credits",int(reward.credits),"case_reward",case_tx+":credits")
    if int(reward.gold) > 0:
        state.apply_wallet_delta("gold",int(reward.gold),"case_reward",case_tx+":gold")
    _pull_authoritative_wallet()
    save_local()
    return {"ok":true,"reward":reward,"probabilities":Economy.CASE_DROP_RATES}
