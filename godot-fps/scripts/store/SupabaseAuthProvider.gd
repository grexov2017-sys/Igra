extends IAuthProvider
class_name BlackTideSupabaseAuth
var url=""
var key=""
var token=""
var user_id=""
var http: HTTPRequest
func configure(project_url: String,publishable_key: String) -> void:
    url=project_url.trim_suffix("/")
    key=publishable_key
    if http==null:
        http=HTTPRequest.new()
        http.timeout = 8.0
        http.max_redirects = 4
        Engine.get_main_loop().root.add_child(http)
func sign_in_guest() -> Dictionary:
    if url.is_empty() or key.is_empty(): return {}
    if http.request(url+"/auth/v1/signup",PackedStringArray(["apikey: "+key,"Content-Type: application/json"]),HTTPClient.METHOD_POST,"{}")!=OK: return {}
    var response: Array=await http.request_completed
    if response[1]<200 or response[1]>=300: return {}
    var data: Dictionary=JSON.parse_string(response[3].get_string_from_utf8())
    token=str(data.get("access_token",""))
    var user: Dictionary=data.get("user",{})
    user_id=str(data.get("id",user.get("id","")))
    if not user_id.is_empty():
        var scene_tree := Engine.get_main_loop() as SceneTree
        var game_state: Node = scene_tree.root.get_node_or_null("BlackTideGameState")
        if game_state:
            game_state.call("configure_cloud_session",url,key,token,user_id)
        return {"user_id":user_id,"provider":"supabase"}
    return {}
func load_progress() -> Dictionary:
    if token.is_empty(): return {}
    var headers=PackedStringArray(["apikey: "+key,"Authorization: Bearer "+token])
    if http.request(url+"/rest/v1/black_tide_progress?select=profile,progress&user_id=eq."+user_id,headers)!=OK: return {}
    var response: Array=await http.request_completed
    if response[1]<200 or response[1]>=300: return {}
    var rows: Variant=JSON.parse_string(response[3].get_string_from_utf8())
    if rows is Array and not rows.is_empty():
        var saved: Dictionary = rows[0]
        var scene_tree := Engine.get_main_loop() as SceneTree
        var game_state: Node = scene_tree.root.get_node_or_null("BlackTideGameState")
        if game_state:
            var profile: Dictionary = saved.get("profile",{})
            var progress: Dictionary = saved.get("progress",{})
            game_state.set("credits",int(profile.get("credits",game_state.get("credits"))))
            game_state.set("gold",int(profile.get("gold",game_state.get("gold"))))
            game_state.set("xp",int(progress.get("xp",game_state.get("xp"))))
            game_state.set("battle_pass_level",int(progress.get("battle_pass_level",game_state.get("battle_pass_level"))))
            game_state.set("contracts",progress.get("contracts",game_state.get("contracts")))
            game_state.set("inventory",progress.get("inventory",game_state.get("inventory")))
            var progression := scene_tree.root.get_node_or_null("BlackTide/ProgressionSystem")
            if progression != null:
                var wallet: Dictionary = progression.get("wallet")
                wallet["event_tokens"] = int(progress.get("event_tokens",wallet.get("event_tokens",0)))
                progression.set("wallet",wallet)
            game_state.call("save_profile")
        return saved
    return {}
func save_progress(data: Dictionary) -> bool:
    if token.is_empty(): return false
    var headers=PackedStringArray(["apikey: "+key,"Authorization: Bearer "+token,"Content-Type: application/json","Prefer: resolution=merge-duplicates"])
    var body={"user_id":user_id,"profile":data.get("profile",{}),"progress":data.get("progress",{})}
    if http.request(url+"/rest/v1/black_tide_progress",headers,HTTPClient.METHOD_POST,JSON.stringify(body))!=OK: return false
    var response: Array=await http.request_completed
    return response[1]>=200 and response[1]<300
