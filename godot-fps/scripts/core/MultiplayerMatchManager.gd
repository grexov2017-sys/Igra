extends Node
class_name BlackTideMultiplayerMatch

signal lobby_updated(snapshot: Dictionary)
signal match_event_received(event: Dictionary)
signal offline_fallback()

const MAX_TEAM_SIZE := 5
const HEARTBEAT_INTERVAL := 25.0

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

func configure(supabase_url: String, public_key: String, uid: String, jwt_access_token: String = "") -> void:
    var ws_url := supabase_url.replace("https://", "wss://").trim_suffix("/")
    endpoint = ws_url + "/realtime/v1/websocket?apikey=" + public_key.uri_encode() + "&vsn=1.0.0"
    player_id = uid
    access_token = jwt_access_token

func join_5v5(room: String) -> void:
    room_id = room.strip_edges()
    if endpoint.is_empty() or room_id.is_empty() or access_token.is_empty():
        offline_fallback.emit()
        return
    var error_code: Error = socket.connect_to_url(endpoint)
    if error_code != OK:
        connected = false
        offline_fallback.emit()

func _process(delta: float) -> void:
    socket.poll()
    var state: int = socket.get_ready_state()
    if state == WebSocketPeer.STATE_OPEN:
        if not connected:
            connected = true
            joined = false
            _join_room()
        _read_packets()
        _flush_outbound()
        heartbeat_elapsed += delta
        if heartbeat_elapsed >= HEARTBEAT_INTERVAL:
            heartbeat_elapsed = 0.0
            _send_packet({"topic": "phoenix", "event": "heartbeat", "payload": {}, "ref": str(Time.get_ticks_msec())})
    elif state == WebSocketPeer.STATE_CLOSED and connected:
        connected = false
        joined = false
        outbound.clear()
        offline_fallback.emit()

func _join_room() -> void:
    var topic := "realtime:public:bt_room_" + room_id
    _send_packet({
        "topic": topic,
        "event": "phx_join",
        "payload": {
            "config": {"broadcast": {"self": true}, "presence": {"key": player_id}},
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
        elif not response.is_empty():
            push_warning("BLACK TIDE Realtime join returned an error.")
    elif event_name == "broadcast":
        var data: Variant = payload.get("payload", {})
        if data is Dictionary:
            match_event_received.emit(data)
    elif event_name == "presence_state":
        snapshot["presence"] = payload
        lobby_updated.emit(snapshot.duplicate(true))
    elif event_name == "presence_diff":
        snapshot["presence_diff"] = payload
        lobby_updated.emit(snapshot.duplicate(true))

func publish(kind: String, data: Dictionary) -> void:
    if not connected or not joined:
        return
    var topic := "realtime:public:bt_room_" + room_id
    outbound.append({
        "topic": topic,
        "event": "broadcast",
        "payload": {
            "type": "broadcast",
            "event": kind,
            "payload": {"player_id": player_id, "kind": kind, "data": data}
        },
        "ref": str(Time.get_ticks_msec())
    })

func publish_transform(position: Vector3, yaw: float) -> void:
    publish("position", {"p": [position.x, position.y, position.z], "yaw": yaw})

func publish_shot(origin: Vector3, direction: Vector3, weapon: String) -> void:
    publish("shot", {"origin": [origin.x, origin.y, origin.z], "direction": [direction.x, direction.y, direction.z], "weapon": weapon})

func publish_hit(target_id: String, damage: float) -> void:
    publish("hit", {"target": target_id, "damage": damage})

func publish_killstreak(streak_id: String) -> void:
    publish("killstreak", {"id": streak_id})

func team_slots(team: String) -> int:
    var members: Array = snapshot.get(team, [])
    return max(0, MAX_TEAM_SIZE - members.size())

func close_room() -> void:
    if connected:
        socket.close()
    connected = false
    joined = false
    outbound.clear()
