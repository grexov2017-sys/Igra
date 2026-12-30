extends Node
class_name BlackTideStore
const Local=preload("res://scripts/store/LocalAuthProvider.gd")
const Billing=preload("res://scripts/store/MockBillingProvider.gd")
var credits=1200
var gold=50
var owned=["bt04_carbine"]
var auth: RefCounted
var billing: RefCounted
func _ready() -> void:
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
func buy_gold_demo(sku: String) -> Dictionary:
    var result: Dictionary=billing.purchase_gold(sku)
    if result.get("ok",false):
        gold+=int(result.gold)
        save_local()
    return result
func save_local() -> void:
    auth.save_progress({"credits":credits,"gold":gold,"owned":owned})
