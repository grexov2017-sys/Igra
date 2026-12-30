extends Node
signal currency_changed(credits: int, gold: int)
signal inventory_changed
signal progression_changed
var credits := 0
var gold := 0
var xp := 0
var battle_pass_level := 1
var inventory: Dictionary = {"weapons":["bt_ar01"],"masks":[],"gloves":[],"skins":[],"cases":[]}
var contracts: Dictionary = {"wins":0,"kills":0,"matches":0}
var profile_path := "user://black_tide_profile.cfg"
func _ready() -> void:
    load_profile()
func add_currency(kind: String, amount: int) -> void:
    if kind == "gold": gold = maxi(0,gold+amount)
    else: credits = maxi(0,credits+amount)
    currency_changed.emit(credits,gold)
    save_profile()
func add_match_rewards(base_credits: int, base_xp: int, credit_mult: float, xp_mult: float) -> void:
    add_currency("credits",roundi(base_credits*credit_mult))
    xp += roundi(base_xp*xp_mult)
    battle_pass_level = 1 + int(xp/1000)
    contracts["matches"] = int(contracts.get("matches",0))+1
    progression_changed.emit()
    save_profile()
func unlock_item(kind: String, item_id: String) -> void:
    if not inventory.has(kind): inventory[kind]=[]
    if not inventory[kind].has(item_id):
        inventory[kind].append(item_id)
        inventory_changed.emit()
        save_profile()
func save_profile() -> void:
    var cfg := ConfigFile.new()
    cfg.set_value("wallet","credits",credits)
    cfg.set_value("wallet","gold",gold)
    cfg.set_value("progress","xp",xp)
    cfg.set_value("progress","battle_pass_level",battle_pass_level)
    cfg.set_value("progress","contracts",contracts)
    cfg.set_value("inventory","items",inventory)
    cfg.save(profile_path)
func load_profile() -> void:
    var cfg := ConfigFile.new()
    if cfg.load(profile_path)!=OK: return
    credits=int(cfg.get_value("wallet","credits",0))
    gold=int(cfg.get_value("wallet","gold",0))
    xp=int(cfg.get_value("progress","xp",0))
    battle_pass_level=int(cfg.get_value("progress","battle_pass_level",1))
    contracts=cfg.get_value("progress","contracts",contracts)
    inventory=cfg.get_value("inventory","items",inventory)
