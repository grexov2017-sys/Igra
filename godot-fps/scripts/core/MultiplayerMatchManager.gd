extends Node
class_name BlackTideMultiplayerMatch
const CombatMath = preload("res://scripts/core/CombatMath.gd")

signal lobby_updated(snapshot: Dictionary)
signal match_event_received(event: Dictionary)
signal offline_fallback()
signal room_joined()
signal match_snapshot_restored(snapshot: Dictionary)

const MAX_TEAM_SIZE := 5
const HEARTBEAT_INTERVAL := 25.0
const SERVER_POSITION_INTERVAL_MS := 500

var socket := WebSocketPeer.new()
var connected := false
var joined := false
var room_id := ""
var player_id := ""
var endpoint := ""
var access_token := ""
var outbound: Array[Dictionary] = []
var snapshot: Dictionary = {"blue": [], "red": [], "phase": "waiting"}
var heartbeat_elapsed := 0.0
var match_uuid := ""
var room_code := ""
var host_authority := false
var http: HTTPRequest
var destructible_http: HTTPRequest
var destructible_rpc_queue: Array[Dictionary] = []
var destructible_rpc_busy := false
var public_key := ""
var player_event_queue: Array[Dictionary] = []
var player_rpc_busy := false
var player_rpc_retry_remaining := 0.0
var reconnect_pending := false
var reconnect_remaining := 0.0
var reconnect_attempts := 0
var last_position_rpc_msec := 0
var next_client_seq := 1
var snapshot_ready := false
var room_join_signal_emitted := false
var pending_match_events_path := "user://bt_pending_match_events.json"

func configure(supabase_url: String, public_key: String, uid: String, jwt_access_token: String = "") -> void:
    var ws_url := supabase_url.replace("https://", "wss://").trim_suffix("/")
    endpoint = ws_url + "/realtime/v1/websocket?apikey=" + public_key.uri_encode() + "&vsn=1.0.0"
    player_id = uid
    access_token = jwt_access_token
    self.public_key = public_key
    if http == null:
        http = HTTPRequest.new()
        http.timeout = 8.0
        http.max_redirects = 4
        add_child(http)
    if destructible_http == null:
        destructible_http = HTTPRequest.new()
        destructible_http.timeout = 8.0
        destructible_http.max_redirects = 4
        add_child(destructible_http)

func create_5v5(room_code: String, map_id: String = "shlyuz", mode: String = "team_deathmatch") -> void:
    host_authority = true
    self.room_code = room_code.strip_edges()
    var result: Variant = await _rpc("bt_create_match", {"p_room_code":self.room_code,"p_map_id":map_id,"p_mode":mode})
    if result == null or str(result).is_empty():
        offline_fallback.emit()
        return
    match_uuid = str(result)
    room_id = match_uuid
    _restore_match_protocol_state()
    _connect_room()

func join_5v5(room: String) -> void:
    host_authority = false
    var room_code := room.strip_edges()
    self.room_code = room_code
    var result: Variant = await _rpc("bt_join_match", {"p_room_code":room_code})
    if result == null or str(result).is_empty():
        result = await _rpc("bt_create_match", {"p_room_code":room_code,"p_map_id":"shlyuz","p_mode":"team_deathmatch"})
        host_authority = result != null and not str(result).is_empty()
    if result == null or str(result).is_empty():
        offline_fallback.emit()
        return
    match_uuid = str(result)
    room_id = match_uuid
    _restore_match_protocol_state()
    _connect_room()

func _rpc(function_name: String, body: Dictionary) -> Variant:
    return await _rpc_using(http,function_name,body)

func wait_for_match_finalized(timeout_seconds: float = 5.0) -> bool:
    if match_uuid.is_empty() or not is_instance_valid(http):
        return false
    var deadline := Time.get_ticks_msec() + int(maxf(0.5,timeout_seconds) * 1000.0)
    while Time.get_ticks_msec() < deadline:
        var response: Variant = await _rpc("bt_match_snapshot", {"p_match_id":match_uuid})
        if response is Dictionary:
            var match_state: Variant = response.get("state", {})
            if str(response.get("status","")) == "finished" and match_state is Dictionary and bool(match_state.get("server_finalized",false)):
                return true
        await get_tree().create_timer(0.25).timeout
    return false


func _rpc_using(request_node: HTTPRequest, function_name: String, body: Dictionary) -> Variant:
    if request_node == null or access_token.is_empty() or public_key.is_empty():
        return null
    var base_url := endpoint.replace("wss://","https://").split("/realtime/")[0]
    var headers := PackedStringArray(["apikey: "+public_key,"Authorization: Bearer "+access_token,"Content-Type: application/json"])
    var error_code := request_node.request(base_url+"/rest/v1/rpc/"+function_name,headers,HTTPClient.METHOD_POST,JSON.stringify(body))
    if error_code != OK:
        return null
    var response: Array = await request_node.request_completed
    if response[1] < 200 or response[1] >= 300:
        var error_body: String = response[3].get_string_from_utf8()
        push_warning("BLACK TIDE Supabase RPC failed: "+str(response[1]))
        return {"_rpc_error":true,"status":int(response[1]),"body":error_body}
    return JSON.parse_string(response[3].get_string_from_utf8())

func _connect_room() -> void:
    if match_uuid.is_empty() or endpoint.is_empty():
        return
    socket = WebSocketPeer.new()
    var error_code: Error = socket.connect_to_url(endpoint)
    if error_code != OK:
        connected = false
        joined = false
        snapshot_ready = false
        _schedule_reconnect()
        offline_fallback.emit()

func _process(delta: float) -> void:
    if player_rpc_retry_remaining > 0.0:
        player_rpc_retry_remaining = maxf(0.0,player_rpc_retry_remaining-delta)
    if reconnect_pending:
        reconnect_remaining = maxf(0.0,reconnect_remaining-delta)
        if reconnect_remaining <= 0.0:
            reconnect_pending = false
            _connect_room()
    if player_rpc_retry_remaining <= 0.0 and joined and not snapshot_ready:
        _restore_authoritative_snapshot()
    elif player_rpc_retry_remaining <= 0.0 and snapshot_ready and not player_rpc_busy and not player_event_queue.is_empty():
        _drain_player_events()
    socket.poll()
    var state: int = socket.get_ready_state()
    if state == WebSocketPeer.STATE_OPEN:
        if not connected:
            connected = true
            reconnect_attempts = 0
            reconnect_pending = false
            joined = false
            snapshot_ready = false
            room_join_signal_emitted = false
            _join_room()
        _read_packets()
        _flush_outbound()
        heartbeat_elapsed += delta
        if heartbeat_elapsed >= HEARTBEAT_INTERVAL:
            heartbeat_elapsed = 0.0
            _send_packet({"topic": "phoenix", "event": "heartbeat", "payload": {}, "ref": str(Time.get_ticks_msec())})
    elif state == WebSocketPeer.STATE_CLOSED and not match_uuid.is_empty() and not reconnect_pending:
        if connected:
            connected = false
            joined = false
            snapshot_ready = false
            outbound.clear()
            _save_pending_match_events()
            offline_fallback.emit()
        _schedule_reconnect()

func _schedule_reconnect() -> void:
    if match_uuid.is_empty():
        return
    reconnect_attempts += 1
    reconnect_remaining = minf(15.0, pow(2.0, float(mini(reconnect_attempts, 4))))
    reconnect_pending = true

func _join_room() -> void:
    var topic := "realtime:bt_room_" + room_id
    _send_packet({
        "topic": topic,
        "event": "phx_join",
        "payload": {
            "config": {"private": true, "broadcast": {"self": true}, "presence": {"key": player_id}},
            "access_token": access_token
        },
        "ref": "1"
    })

func _read_packets() -> void:
    while socket.get_available_packet_count() > 0:
        var raw: String = socket.get_packet().get_string_from_utf8()
        var parsed: Variant = JSON.parse_string(raw)
        if parsed is Dictionary:
            _handle_message(parsed)

func _flush_outbound() -> void:
    while not outbound.is_empty() and connected:
        var packet: Dictionary = outbound.pop_front()
        _send_packet(packet)

func _send_packet(packet: Dictionary) -> void:
    if socket.get_ready_state() != WebSocketPeer.STATE_OPEN:
        return
    var result: Error = socket.send_text(JSON.stringify(packet))
    if result != OK:
        push_warning("BLACK TIDE Realtime send failed: " + error_string(result))

func _handle_message(message: Dictionary) -> void:
    var event_name := str(message.get("event", ""))
    var payload: Dictionary = message.get("payload", {})
    if event_name == "phx_reply":
        var response: Dictionary = payload.get("response", {})
        if str(payload.get("status", "")) == "ok":
            joined = true
            snapshot["phase"] = "waiting"
            lobby_updated.emit(snapshot.duplicate(true))
            _restore_authoritative_snapshot()
        elif not response.is_empty():
            push_warning("BLACK TIDE Realtime join returned an error.")
    elif event_name == "broadcast":
        # Gameplay state is accepted only from the reserved database-owned event.
        # The Realtime RLS policy prevents authenticated clients from publishing this event name.
        if str(payload.get("event", "")) == "server_result":
            var data: Variant = payload.get("payload", {})
            if data is Dictionary and str(data.get("kind", "")) == "server_result":
                match_event_received.emit(data)
    elif event_name == "presence_state":
        snapshot["presence"] = payload
        lobby_updated.emit(snapshot.duplicate(true))
        if host_authority and payload.size() >= 10:
            _submit_player_event({"kind":"start","player_id":player_id})
    elif event_name == "presence_diff":
        snapshot["presence_diff"] = payload
        lobby_updated.emit(snapshot.duplicate(true))

func publish(kind: String, data: Dictionary) -> void:
    if match_uuid.is_empty() or player_id.is_empty():
        return
    var player_event: Dictionary = data.duplicate(true)
    player_event["kind"] = kind
    player_event["player_id"] = player_id
    # Never fan out a gameplay event before the authenticated RPC has committed it.
    _submit_player_event(player_event)

func publish_transform(position: Vector3, yaw: float, animation: String = "idle", pitch: float = 0.0) -> void:
    if not connected or not joined:
        return
    var transform_data := {"position":[position.x,position.y,position.z],"rotation":[pitch,yaw,0.0],"animation":animation}
    var now_msec := Time.get_ticks_msec()
    if now_msec-last_position_rpc_msec >= SERVER_POSITION_INTERVAL_MS:
        last_position_rpc_msec = now_msec
        var server_event: Dictionary = transform_data.duplicate(true)
        server_event["kind"] = "position"
        server_event["player_id"] = player_id
        _submit_player_event(server_event)

func _restore_authoritative_snapshot() -> void:
    if match_uuid.is_empty() or player_id.is_empty():
        return
    snapshot_ready = false
    var result: Variant = await _rpc("bt_match_snapshot", {"p_match_id":match_uuid})
    if not (result is Dictionary) or not bool(result.get("ok",false)):
        push_warning("BLACK TIDE authoritative snapshot unavailable; pending commands remain queued.")
        player_rpc_retry_remaining = 2.0
        return
    var accepted_seq := int(result.get("last_client_seq",0))
    var reconciled: Array[Dictionary] = []
    var highest_seq := accepted_seq
    for item in player_event_queue:
        var seq := int(item.get("client_seq",0))
        highest_seq = maxi(highest_seq,seq)
        if seq > accepted_seq:
            reconciled.append(item)
    player_event_queue = reconciled
    next_client_seq = maxi(accepted_seq+1,highest_seq+1)
    snapshot["authoritative"] = result.duplicate(true)
    snapshot["phase"] = str(result.get("status","waiting"))
    snapshot_ready = true
    _save_pending_match_events()
    match_snapshot_restored.emit(result.duplicate(true))
    lobby_updated.emit(snapshot.duplicate(true))
    if not room_join_signal_emitted:
        room_join_signal_emitted = true
        room_joined.emit()
    if not player_event_queue.is_empty():
        _drain_player_events()

func _submit_player_event(event_payload: Dictionary) -> void:
    if match_uuid.is_empty() or player_id.is_empty():
        return
    var owned_event := event_payload.duplicate(true)
    owned_event["player_id"] = player_id
    owned_event["event_id"] = _new_event_uuid()
    owned_event["client_seq"] = next_client_seq
    next_client_seq += 1
    player_event_queue.append(owned_event)
    _save_pending_match_events()

func _drain_player_events() -> void:
    if player_rpc_busy or player_event_queue.is_empty():
        return
    player_rpc_busy = true
    while not player_event_queue.is_empty() and connected and joined and snapshot_ready:
        var event_payload: Dictionary = player_event_queue[0]
        var response: Variant = await _rpc("bt_match_command",{
            "p_match_id":match_uuid,
            "p_event_id":str(event_payload.get("event_id","")),
            "p_client_seq":int(event_payload.get("client_seq",0)),
            "p_event":event_payload
        })
        if response is Dictionary and bool(response.get("ok",false)):
            player_event_queue.pop_front()
            _save_pending_match_events()
        elif response is Dictionary and bool(response.get("_rpc_error",false)) and int(response.get("status",0)) in [400,409]:
            var rejected_seq := int(event_payload.get("client_seq",0))
            var rejected_status := int(response.get("status",0))
            _drop_rejected_event_and_resequence(rejected_seq)
            match_event_received.emit({"kind":"server_reject","data":{"event":event_payload.duplicate(true),"status":rejected_status,"body":str(response.get("body",""))}})
            snapshot_ready = false
            player_rpc_retry_remaining = 0.25
            push_warning("BLACK TIDE command was rejected by the server; pending sequence was reconciled.")
            break
        else:
            # Keep transient failures and authentication errors for retry after connectivity is restored.
            push_warning("BLACK TIDE command was not acknowledged; retaining it for retry.")
            player_rpc_retry_remaining = 1.0
            break
    player_rpc_busy = false

func _drop_rejected_event_and_resequence(rejected_seq: int) -> void:
    if player_event_queue.is_empty() or int(player_event_queue[0].get("client_seq",0)) != rejected_seq:
        return
    player_event_queue.pop_front()
    var next_sequence := rejected_seq
    for index in range(player_event_queue.size()):
        var pending: Dictionary = player_event_queue[index].duplicate(true)
        pending["client_seq"] = next_sequence
        pending["event_id"] = _new_event_uuid()
        player_event_queue[index] = pending
        next_sequence += 1
    next_client_seq = next_sequence
    _save_pending_match_events()

func _new_event_uuid() -> String:
    var bytes := Crypto.new().generate_random_bytes(16).hex_encode()
    return "%s-%s-%s-%s-%s" % [bytes.substr(0,8),bytes.substr(8,4),bytes.substr(12,4),bytes.substr(16,4),bytes.substr(20,12)]

func _restore_match_protocol_state() -> void:
    next_client_seq = 1
    player_event_queue.clear()
    if not FileAccess.file_exists(pending_match_events_path):
        return
    var parsed: Variant = JSON.parse_string(FileAccess.get_file_as_string(pending_match_events_path))
    if parsed is Dictionary and str(parsed.get("match_id","")) == match_uuid:
        next_client_seq = maxi(1,int(parsed.get("next_client_seq",1)))
        var queued: Variant = parsed.get("events",[])
        if queued is Array:
            for item in queued:
                if item is Dictionary:
                    player_event_queue.append(item)

func _save_pending_match_events() -> void:
    if match_uuid.is_empty():
        return
    var file := FileAccess.open(pending_match_events_path,FileAccess.WRITE)
    if file:
        file.store_string(JSON.stringify({"match_id":match_uuid,"next_client_seq":next_client_seq,"events":player_event_queue}))

func request_destructible_damage(object_id: String, object_kind: String, position: Vector3, damage: float, source: String) -> Dictionary:
    if match_uuid.is_empty() or player_id.is_empty() or not connected or not joined or destructible_http == null:
        return {}
    var ticket: Dictionary = {"payload":{"p_match_id":match_uuid,"p_object_id":object_id,"p_object_kind":object_kind,"p_position":[position.x,position.y,position.z],"p_damage":clampf(damage,0.0,300.0),"p_source":source},"result":{},"completed":false,"object_id":object_id,"source":source}
    destructible_rpc_queue.append(ticket)
    if not destructible_rpc_busy:
        _drain_destructible_rpc_queue()
    while not bool(ticket.completed):
        await get_tree().process_frame
        if not connected:
            return {}
    return ticket.result

func _drain_destructible_rpc_queue() -> void:
    if destructible_rpc_busy:
        return
    destructible_rpc_busy = true
    while not destructible_rpc_queue.is_empty() and connected and joined:
        var ticket: Dictionary = destructible_rpc_queue.pop_front()
        var response: Variant = await _rpc_using(destructible_http,"bt_damage_destructible",ticket.payload)
        if response is Dictionary and bool(response.get("ok",false)):
            ticket.result = response
        ticket.completed = true
    for ticket in destructible_rpc_queue:
        ticket.completed = true
    destructible_rpc_queue.clear()
    destructible_rpc_busy = false

func publish_shot(origin: Vector3, direction: Vector3, weapon: String) -> void:
    publish("shot", {"origin":[origin.x,origin.y,origin.z],"direction":[direction.x,direction.y,direction.z],"weapon_id":weapon})

func publish_hit(target_id: String, hitbox: String = "chest") -> void:
    publish("hit", {"attacker_id":player_id,"target_id":target_id,"hitbox":hitbox})

func publish_killstreak(streak_id: String) -> void:
    publish("killstreak", {"id": streak_id})

func team_slots(team: String) -> int:
    if team not in ["blue", "red"]:
        return 0
    var members_value: Variant = snapshot.get(team, [])
    if not members_value is Array:
        return 0
    return maxi(0, MAX_TEAM_SIZE - (members_value as Array).size())

func close_room() -> void:
    if connected or socket.get_ready_state() != WebSocketPeer.STATE_CLOSED:
        socket.close()
    connected = false
    joined = false
    reconnect_pending = false
    reconnect_remaining = 0.0
    reconnect_attempts = 0
    outbound.clear()
    _save_pending_match_events()
    destructible_rpc_queue.clear()
    destructible_rpc_busy = false
    player_rpc_busy = false
    match_uuid = ""
    room_id = ""
    room_code = ""
    host_authority = false
    last_position_rpc_msec = 0

func _validate_hit_with_combat_math(event_payload: Dictionary) -> bool:
    var root := get_node_or_null("/root/BlackTide")
    if root == null:
        return false
    var attacker_id := str(event_payload.get("attacker_id",""))
    var target_id := str(event_payload.get("target_id",""))
    var attacker: Node3D
    var target: Node3D
    if attacker_id == player_id:
        attacker = root.get_node_or_null("Player") as Node3D
    else:
        attacker = root.get_node_or_null("RemotePlayer_"+attacker_id.left(8)) as Node3D
    if target_id == player_id:
        target = root.get_node_or_null("Player") as Node3D
    else:
        target = root.get_node_or_null("RemotePlayer_"+target_id.left(8)) as Node3D
    if not is_instance_valid(attacker) or not is_instance_valid(target):
        return false
    var weapon_id := "BT-AR01"
    if attacker_id == player_id:
        var local_player := attacker as BlackTidePlayer
        if is_instance_valid(local_player) and local_player.weapon:
            weapon_id = str(local_player.weapon.get("weapon_id"))
    elif attacker is BlackTideRemoteCombatant:
        weapon_id = str(attacker.get("weapon_id"))
    var base_damage := 26.0
    if weapon_id.begins_with("BT-SR"):
        base_damage = 88.0
    elif weapon_id.begins_with("BT-SMG"):
        base_damage = 21.0
    elif weapon_id.begins_with("BT-MG"):
        base_damage = 30.0
    elif weapon_id.begins_with("BT-SG"):
        base_damage = 65.0
    elif weapon_id.begins_with("BT-PT"):
        base_damage = 34.0
    elif weapon_id.begins_with("BT-BL"):
        base_damage = 100.0
    var distance := attacker.global_position.distance_to(target.global_position)
    var validated_damage := CombatMath.calculate_damage(base_damage,str(event_payload.get("hitbox","chest")),distance,35.0,150.0,1.0,0.0,0.0)
    if validated_damage <= 0.0:
        return false
    event_payload["host_validated_damage"] = validated_damage
    return true
