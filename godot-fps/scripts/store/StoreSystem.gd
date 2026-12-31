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
func purchase(item: String,cost: int) -> bool:
    if cost<0 or cost>credits or owned.has(item): return false
    credits-=cost
    owned.append(item)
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
        gold += int(result.get("gold",GOLD_PACKS.get(sku,0)))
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
    auth.save_progress({"credits":credits,"gold":gold,"owned":owned})
    _sync_progression_wallet()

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
    if cost < 0 or credits < cost:
        return {"ok":false,"reason":"insufficient_credits"}
    credits -= cost
    var rarity: String = Economy.roll_case(case_rng)
    var reward: Dictionary = {"rarity":rarity,"credits":0,"gold":0}
    match rarity:
        "common": reward.credits = 150
        "rare": reward.credits = 350
        "epic": reward.gold = 8
        "legendary": reward.gold = 20
        "mythic": reward.gold = 75
    credits += int(reward.credits)
    gold += int(reward.gold)
    save_local()
    return {"ok":true,"reward":reward,"probabilities":Economy.CASE_DROP_RATES}
