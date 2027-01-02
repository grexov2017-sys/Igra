extends Node
class_name BlackTideClanSystem
signal clan_changed(clan: Dictionary)
var clan := {}
var leaderboard: Array[Dictionary] = []
var cloud_url := ""
var cloud_key := ""
var cloud_token := ""
var cloud_user_id := ""
var cloud_http: HTTPRequest
var clan_socket := WebSocketPeer.new()
var clan_channel_connected := false
var clan_join_pending := false
var clan_topic := ""
signal cloud_error(message: String)
signal clan_message_received(message: Dictionary)
const SAVE_PATH := "user://black_tide_clans.json"
func _ready() -> void:
    load_local()

func _process(_delta: float) -> void:
    clan_socket.poll()
    if clan_socket.get_ready_state() == WebSocketPeer.STATE_OPEN:
        if not clan_channel_connected and not clan_topic.is_empty():
            _join_clan_realtime()
        while clan_socket.get_available_packet_count() > 0:
            var raw := clan_socket.get_packet().get_string_from_utf8()
            var parsed: Variant = JSON.parse_string(raw)
            if parsed is Dictionary and str(parsed.get("event","")) == "phx_reply":
                var reply: Dictionary = parsed.get("payload",{})
                clan_join_pending = false
                clan_channel_connected = str(reply.get("status","")) == "ok"
                if not clan_channel_connected:
                    cloud_error.emit("Clan Realtime subscription rejected.")
            elif parsed is Dictionary and str(parsed.get("event","")) == "broadcast":
                var payload: Dictionary = parsed.get("payload",{}).get("payload",{})
                if str(payload.get("event","")) == "clan_chat":
                    clan_message_received.emit(payload.get("data",{}))
    elif clan_socket.get_ready_state() == WebSocketPeer.STATE_CLOSED and clan_channel_connected:
        clan_channel_connected = false
        clan_join_pending = false
func create_clan(tag: String, emblem: String, founder: String) -> bool:
    if not cloud_token.is_empty():
        cloud_error.emit("Cloud sessions must create clans through bt_create_clan.")
        return false
    var clean := tag.strip_edges().to_upper()
    if clean.length() < 2 or clean.length() > 5 or not clean.is_valid_identifier():
        return false
    clan = {"tag":clean,"emblem":emblem,"members":[{"id":founder,"role":"leader","cups":0}],"cups":0}
    save_local()
    clan_changed.emit(clan.duplicate(true))
    return true
func invite_member(uid: String) -> bool:
    if not cloud_token.is_empty():
        cloud_error.emit("Cloud sessions must use the server clan membership RPC.")
        return false
    if clan.is_empty() or uid.is_empty() or clan.members.size() >= 50: return false
    for member in clan.members:
        if member.id == uid: return false
    clan.members.append({"id":uid,"role":"fighter","cups":0})
    save_local()
    clan_changed.emit(clan.duplicate(true))
    return true
func add_cups(uid: String, amount: int) -> void:
    if clan.is_empty():
        return
    if not cloud_token.is_empty():
        if str(clan.get("id","")).is_empty():
            cloud_error.emit("Cloud clan identity is missing; local cup awards are disabled.")
            return
        _refresh_clan_cloud()
        return
    clan.cups = int(clan.cups) + maxi(0,amount)
    for member in clan.get("members",[]):
        if str(member.get("id","")) == uid:
            member["cups"] = int(member.get("cups",0))+maxi(0,amount)
    save_local()
    clan_changed.emit(clan.duplicate(true))

func _refresh_clan_cloud() -> void:
    var clan_id := str(clan.get("id",""))
    var rows: Variant = await _cloud_request("/rest/v1/black_tide_clans?select=id,name,tag,emblem,cups&id=eq."+clan_id.uri_encode())
    if rows is Array and not rows.is_empty():
        clan = rows[0]
        save_local()
        clan_changed.emit(clan.duplicate(true))
func set_global_leaderboard(rows: Array[Dictionary]) -> void:
    leaderboard = rows.duplicate(true)
    leaderboard.sort_custom(func(a,b): return int(a.get("cups",0)) > int(b.get("cups",0)))
func save_local() -> void:
    var f := FileAccess.open(SAVE_PATH,FileAccess.WRITE)
    if f: f.store_string(JSON.stringify({"clan":clan,"leaderboard":leaderboard}))
func load_local() -> void:
    if not FileAccess.file_exists(SAVE_PATH): return
    var parsed: Variant = JSON.parse_string(FileAccess.get_file_as_string(SAVE_PATH))
    if parsed is Dictionary:
        clan = parsed.get("clan",{})
        leaderboard = parsed.get("leaderboard",[])

func configure_cloud(project_url: String, publishable_key: String, access_token: String, user_id: String = "") -> void:
    cloud_url = project_url.trim_suffix("/")
    cloud_key = publishable_key
    cloud_token = access_token
    cloud_user_id = user_id
    if cloud_http == null:
        cloud_http = HTTPRequest.new()
        add_child(cloud_http)
    fetch_top100()
    load_my_clan_cloud()

func _connect_clan_channel() -> void:
    var clan_id := str(clan.get("id",""))
    if clan_id.is_empty() or cloud_url.is_empty() or cloud_token.is_empty():
        return
    if clan_socket.get_ready_state() == WebSocketPeer.STATE_OPEN:
        clan_socket.close()
    clan_channel_connected = false
    clan_join_pending = false
    var ws_url := cloud_url.replace("https://","wss://")+"/realtime/v1/websocket?apikey="+cloud_key.uri_encode()+"&vsn=1.0.0"
    if clan_socket.connect_to_url(ws_url) != OK:
        return
    clan_topic = "realtime:public:bt_clan_"+clan_id

func _cloud_request(path: String, method: int = HTTPClient.METHOD_GET, body: Dictionary = {}) -> Variant:
    if cloud_token.is_empty():
        return null
    var request := HTTPRequest.new()
    add_child(request)
    var headers := PackedStringArray(["apikey: "+cloud_key,"Authorization: Bearer "+cloud_token,"Content-Type: application/json"])
    var request_body := "" if method == HTTPClient.METHOD_GET else JSON.stringify(body)
    var error_code := request.request(cloud_url+path,headers,method,request_body)
    if error_code != OK:
        request.queue_free()
        return null
    var response: Array = await request.request_completed
    request.queue_free()
    if response[1] < 200 or response[1] >= 300:
        cloud_error.emit("Supabase HTTP "+str(response[1]))
        return null
    var raw: String = response[3].get_string_from_utf8()
    return JSON.parse_string(raw) if not raw.is_empty() else {}

func create_clan_cloud(name: String, tag: String, emblem: String) -> bool:
    var result: Variant = await _cloud_request("/rest/v1/rpc/bt_create_clan",HTTPClient.METHOD_POST,{"p_name":name,"p_tag":tag,"p_emblem":emblem})
    if result == null or str(result).is_empty():
        return false
    var rows: Variant = await _cloud_request("/rest/v1/black_tide_clans?select=id,name,tag,emblem,cups&id=eq."+str(result))
    if rows is Array and not rows.is_empty():
        clan = rows[0]
        clan_changed.emit(clan.duplicate(true))
        save_local()
        _connect_clan_channel()
        return true
    return false

func search_clans_cloud(search_text: String = "") -> Array[Dictionary]:
    var filter := "&or=(name.ilike.*"+search_text.uri_encode()+"*,tag.ilike.*"+search_text.uri_encode()+"*)" if not search_text.strip_edges().is_empty() else ""
    var rows: Variant = await _cloud_request("/rest/v1/black_tide_clans?select=id,name,tag,emblem,cups&order=cups.desc&limit=50"+filter)
    var result: Array[Dictionary] = []
    if rows is Array:
        for row in rows:
            if row is Dictionary:
                result.append(row)
    return result

func join_clan_cloud(clan_id: String) -> bool:
    var result: Variant = await _cloud_request("/rest/v1/rpc/bt_join_clan",HTTPClient.METHOD_POST,{"p_clan_id":clan_id})
    if result == null or not bool(result):
        return false
    var rows: Variant = await _cloud_request("/rest/v1/black_tide_clans?select=id,name,tag,emblem,cups&id=eq."+clan_id.uri_encode())
    if rows is Array and not rows.is_empty():
        clan = rows[0]
        clan_changed.emit(clan.duplicate(true))
        save_local()
        _connect_clan_channel()
        return true
    return false

func add_friend_cloud(player_id_value: String) -> bool:
    var result: Variant = await _cloud_request("/rest/v1/rpc/bt_add_friend",HTTPClient.METHOD_POST,{"p_player_id":player_id_value})
    return result != null and bool(result)

func fetch_daily_leaderboard_cloud() -> Array[Dictionary]:
    if cloud_user_id.is_empty() or cloud_token.is_empty():
        return []
    var utc_day := Time.get_datetime_string_from_unix_time(int(Time.get_unix_time_from_system()), true).left(10)
    var rows: Variant = await _cloud_request("/rest/v1/black_tide_daily_combat_leaderboard?select=player_id,display_name,kills,headshots,assists,dominations&day=eq."+utc_day.uri_encode()+"&order=kills.desc,headshots.desc&limit=100")
    var result: Array[Dictionary] = []
    if rows is Array:
        for row in rows:
            if row is Dictionary:
                result.append(row)
    return result

func fetch_top100() -> Array[Dictionary]:
    var rows: Variant = await _cloud_request("/rest/v1/black_tide_leaderboard?select=player_id,display_name,cups,wins,kills&order=cups.desc,wins.desc,kills.desc&limit=100")
    if rows is Array:
        var remote: Array[Dictionary] = []
        for row in rows:
            if row is Dictionary:
                remote.append(row)
        if not remote.is_empty():
            set_global_leaderboard(remote)
            save_local()
    return leaderboard.duplicate(true)

func fetch_wallet_transactions_cloud() -> Array[Dictionary]:
    var rows: Variant = await _cloud_request("/rest/v1/black_tide_transactions?select=tx_id,kind,delta_credits,delta_gold,created_at&order=created_at.desc&limit=20")
    var result: Array[Dictionary] = []
    if rows is Array:
        for row in rows:
            if row is Dictionary:
                result.append(row)
    return result

func fetch_clan_blueprint_snapshot() -> Dictionary:
    var result: Variant = await _cloud_request("/rest/v1/rpc/bt_clan_blueprint_snapshot", HTTPClient.METHOD_POST, {})
    return result if result is Dictionary else {}

func request_clan_blueprint_cloud(blueprint_id: String, quantity: int) -> bool:
    var result: Variant = await _cloud_request("/rest/v1/rpc/bt_clan_request_blueprint", HTTPClient.METHOD_POST, {
        "p_blueprint_id": blueprint_id,
        "p_quantity": quantity
    })
    return result is Dictionary and bool(result.get("ok", false))

func donate_clan_blueprint_cloud(request_id: String, quantity: int) -> bool:
    var result: Variant = await _cloud_request("/rest/v1/rpc/bt_clan_donate_blueprint", HTTPClient.METHOD_POST, {
        "p_request_id": request_id,
        "p_quantity": quantity
    })
    return result is Dictionary and bool(result.get("ok", false))

func send_clan_message(message: String) -> bool:
    var clan_id := str(clan.get("id",""))
    var clean := message.strip_edges()
    if clan_id.is_empty() or clean.is_empty() or clean.length()>500:
        return false
    var body := {"clan_id":clan_id,"user_id":cloud_user_id,"body":clean}
    var result: Variant = await _cloud_request("/rest/v1/black_tide_clan_chat",HTTPClient.METHOD_POST,body)
    if result == null:
        return false
    _send_clan_broadcast(body)
    return true

func _send_clan_broadcast(data: Dictionary) -> void:
    if clan_socket.get_ready_state() != WebSocketPeer.STATE_OPEN or not clan_channel_connected:
        return
    var packet := {"topic":clan_topic,"event":"broadcast","payload":{"type":"broadcast","event":"clan_chat","payload":{"event":"clan_chat","data":data}},"ref":str(Time.get_ticks_msec())}
    clan_socket.send_text(JSON.stringify(packet))

func fetch_clan_messages() -> Array[Dictionary]:
    var clan_id := str(clan.get("id",""))
    if clan_id.is_empty():
        return []
    var rows: Variant = await _cloud_request("/rest/v1/black_tide_clan_chat?select=id,user_id,body,created_at&clan_id=eq."+clan_id.uri_encode()+"&order=created_at.desc&limit=50")
    var result: Array[Dictionary] = []
    if rows is Array:
        for row in rows:
            if row is Dictionary:
                result.append(row)
    return result

func invite_to_squad(multiplayer_node: Node, target_player_id: String) -> void:
    if not is_instance_valid(multiplayer_node):
        return
    var room_code_value := str(multiplayer_node.get("room_code"))
    await invite_to_squad_cloud(target_player_id,room_code_value)

func _join_clan_realtime() -> void:
    if clan_socket.get_ready_state() != WebSocketPeer.STATE_OPEN or clan_topic.is_empty() or clan_join_pending:
        return
    var packet := {"topic":clan_topic,"event":"phx_join","payload":{"config":{"private":true,"broadcast":{"self":true},"presence":{"key":cloud_user_id}},"access_token":cloud_token},"ref":"1"}
    clan_socket.send_text(JSON.stringify(packet))
    clan_join_pending = true

func fetch_friends_cloud() -> Array[Dictionary]:
    if cloud_user_id.is_empty():
        return []
    var filter := "or=(requester_id.eq."+cloud_user_id+",addressee_id.eq."+cloud_user_id+")"
    var rows: Variant = await _cloud_request("/rest/v1/black_tide_friends?select=requester_id,addressee_id,status,created_at&"+filter+"&order=created_at.desc")
    var result: Array[Dictionary] = []
    if rows is Array:
        for row in rows:
            if row is Dictionary:
                result.append(row)
    return result

func respond_friend_cloud(requester_id: String, accept: bool) -> bool:
    var result: Variant = await _cloud_request("/rest/v1/rpc/bt_respond_friend",HTTPClient.METHOD_POST,{"p_requester_id":requester_id,"p_accept":accept})
    return result != null and bool(result)

func invite_to_squad_cloud(target_player_id: String, room_code_value: String) -> bool:
    var result: Variant = await _cloud_request("/rest/v1/rpc/bt_invite_friend",HTTPClient.METHOD_POST,{"p_player_id":target_player_id,"p_room_code":room_code_value})
    return result != null and not str(result).is_empty()

func fetch_squad_invites_cloud() -> Array[Dictionary]:
    if cloud_user_id.is_empty():
        return []
    var rows: Variant = await _cloud_request("/rest/v1/black_tide_squad_invites?select=id,inviter_id,room_code,status,created_at&invitee_id=eq."+cloud_user_id.uri_encode()+"&status=eq.pending&order=created_at.desc")
    var result: Array[Dictionary] = []
    if rows is Array:
        for row in rows:
            if row is Dictionary:
                result.append(row)
    return result

func respond_squad_invite_cloud(invite_id: String, accept: bool) -> bool:
    var result: Variant = await _cloud_request("/rest/v1/rpc/bt_respond_squad_invite",HTTPClient.METHOD_POST,{"p_invite_id":invite_id,"p_accept":accept})
    return result != null and bool(result)

func load_my_clan_cloud() -> void:
    if cloud_user_id.is_empty():
        return
    var memberships: Variant = await _cloud_request("/rest/v1/black_tide_clan_members?select=clan_id,role&user_id=eq."+cloud_user_id.uri_encode()+"&limit=1")
    if not (memberships is Array) or memberships.is_empty():
        return
    var clan_id := str(memberships[0].get("clan_id",""))
    var rows: Variant = await _cloud_request("/rest/v1/black_tide_clans?select=id,name,tag,emblem,cups&id=eq."+clan_id.uri_encode())
    if rows is Array and not rows.is_empty():
        clan = rows[0]
        clan_changed.emit(clan.duplicate(true))
        save_local()
        _connect_clan_channel()
