extends Node
const Economy = preload("res://scripts/core/EconomyBalance.gd")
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
var cloud_request: HTTPRequest
var cloud_url := ""
var cloud_key := ""
var cloud_token := ""
var cloud_user_id := ""
var cloud_busy := false
func _ready() -> void:
    cloud_request = HTTPRequest.new()
    cloud_request.name = "ProgressSyncRequest"
    add_child(cloud_request)
    cloud_request.request_completed.connect(_on_cloud_response)
    load_profile()
    _load_cloud_session()
func add_currency(kind: String, amount: int) -> void:
    if kind == "gold": gold = maxi(0,gold+amount)
    else: credits = maxi(0,credits+amount)
    currency_changed.emit(credits,gold)
    save_profile()
func add_match_rewards(base_credits: int, base_xp: int, credit_mult: float, xp_mult: float) -> void:
    add_currency("credits",roundi(base_credits*credit_mult))
    xp += roundi(base_xp*xp_mult)
    battle_pass_level = Economy.level_from_xp(xp)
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
    sync_cloud()
func load_profile() -> void:
    var cfg := ConfigFile.new()
    if cfg.load(profile_path)!=OK: return
    credits=int(cfg.get_value("wallet","credits",0))
    gold=int(cfg.get_value("wallet","gold",0))
    xp=int(cfg.get_value("progress","xp",0))
    battle_pass_level=int(cfg.get_value("progress","battle_pass_level",1))
    contracts=cfg.get_value("progress","contracts",contracts)
    inventory=cfg.get_value("inventory","items",inventory)

func configure_cloud_session(url: String, publishable_key: String, access_token: String, user_id: String) -> void:
    cloud_url = url.trim_suffix("/")
    cloud_key = publishable_key
    cloud_token = access_token
    cloud_user_id = user_id
    _save_cloud_session()

func _load_cloud_session() -> void:
    var cfg := ConfigFile.new()
    if cfg.load("user://supabase_session.cfg") != OK:
        return
    cloud_url = str(cfg.get_value("supabase","url",""))
    cloud_key = str(cfg.get_value("supabase","publishable_key",""))
    cloud_token = str(cfg.get_value("supabase","access_token",""))
    cloud_user_id = str(cfg.get_value("supabase","user_id",""))

func _save_cloud_session() -> void:
    var cfg := ConfigFile.new()
    cfg.set_value("supabase","url",cloud_url)
    cfg.set_value("supabase","publishable_key",cloud_key)
    cfg.set_value("supabase","access_token",cloud_token)
    cfg.set_value("supabase","user_id",cloud_user_id)
    cfg.save("user://supabase_session.cfg")

func clear_cloud_session() -> void:
    cloud_url = ""
    cloud_key = ""
    cloud_token = ""
    cloud_user_id = ""
    var cfg := ConfigFile.new()
    cfg.save("user://supabase_session.cfg")

func sync_cloud() -> void:
    if cloud_busy or cloud_url.is_empty() or cloud_key.is_empty() or cloud_token.is_empty() or cloud_user_id.is_empty():
        return
    if not is_instance_valid(cloud_request):
        return
    var payload := {
        "user_id": cloud_user_id,
        "profile": {"credits": credits, "gold": gold},
        "progress": {"xp": xp, "battle_pass_level": battle_pass_level, "contracts": contracts, "inventory": inventory}
    }
    var headers := PackedStringArray([
        "apikey: " + cloud_key,
        "Authorization: Bearer " + cloud_token,
        "Content-Type: application/json",
        "Prefer: resolution=merge-duplicates,return=minimal"
    ])
    var endpoint := cloud_url + "/rest/v1/black_tide_progress?on_conflict=user_id"
    cloud_busy = true
    var err := cloud_request.request(endpoint,headers,HTTPClient.METHOD_POST,JSON.stringify(payload))
    if err != OK:
        cloud_busy = false
        push_warning("BLACK TIDE cloud sync could not start: %s" % error_string(err))

func _on_cloud_response(_result: int, response_code: int, _headers: PackedStringArray, _body: PackedByteArray) -> void:
    cloud_busy = false
    if response_code < 200 or response_code >= 300:
        push_warning("BLACK TIDE cloud sync returned HTTP %d" % response_code)
