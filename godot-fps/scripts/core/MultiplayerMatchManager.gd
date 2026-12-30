extends Node
class_name BlackTideMultiplayerMatch
signal lobby_updated(snapshot: Dictionary)
signal match_event_received(event: Dictionary)
signal offline_fallback()
const MAX_TEAM_SIZE := 5
var socket := WebSocketPeer.new()
var connected := false
var room_id := ""
var player_id := ""
var api_key := ""
var endpoint := ""
var reconnect_timer := 0.0
var outbound: Array[Dictionary] = []
var snapshot := {"blue":[],"red":[],"phase":"waiting"}
func configure(supabase_url: String, public_key: String, uid: String) -> void:
    endpoint = supabase_url.replace("https://","wss://").trim_suffix("/") + "/realtime/v1/websocket?apikey=" + public_key.uri_encode() + "&vsn=1.0.0"
    api_key = public_key
    player_id = uid
func join_5v5(room: String) -> void:
    room_id = room
    if endpoint.is_empty():
        offline_fallback.emit()
        return
    var err := socket.connect_to_url(endpoint)
    if err != OK:
        connected = false
        offline_fallback.emit()
        return
func _process(_delta: float) -> void:
    socket.poll()
    var state := socket.get_ready_state()
    if state == WebSocketPeer.STATE_OPEN:
        if not connected:
            connected = true
            _send({"topic":"realtime:public:bt_room_" + room_id,"event":"phx_join","payload":{"config":{"broadcast":{"self":true},"presence":{"key":player_id}}},"ref":"1"})
        while socket.get_available_packet_count() > 0:
            var raw := socket.get_packet().get_string_from_utf8()
            var parsed: Variant = JSON.parse_string(raw)
            if parsed is Dictionary:
                _handle_message(parsed)
        while not outbound.is_empty():
            socket.send_text(JSON.stringify(outbound.pop_front()))
    elif state == WebSocketPeer.STATE_CLOSED and connected:
        connected = false
        offline_fallback.emit()
func _handle_message(message: Dictionary) -> void:
    var event := str(message.get("event",""))
    var payload: Dictionary = message.get("payload",{})
    if event == "broadcast":
        var data: Variant = payload.get("payload",{})
        if data is Dictionary:
            match_event_received.emit(data)
    elif event == "presence_state":
        snapshot["presence"] = payload
        lobby_updated.emit(snapshot.duplicate(true))
func publish(kind: String, data: Dictionary) -> void:
    if not connected:
        return
    outbound.append({"topic":"realtime:public:bt_room_" + room_id,"event":"broadcast","payload":{"type":kind,"payload":{"player_id":player_id,"kind":kind,"data":data}},"ref":str(Time.get_ticks_msec())})
func publish_transform(position: Vector3, yaw: float) -> void:
    publish("position",{"p":[position.x,position.y,position.z],"yaw":yaw})
func publish_shot(origin: Vector3, direction: Vector3, weapon: String) -> void:
    publish("shot",{"origin":[origin.x,origin.y,origin.z],"direction":[direction.x,direction.y,direction.z],"weapon":weapon})
func publish_hit(target_id: String, damage: float) -> void:
    publish("hit",{"target":target_id,"damage":damage})
func publish_killstreak(streak_id: String) -> void:
    publish("killstreak",{"id":streak_id})
func team_slots(team: String) -> int:
    var members: Array = snapshot.get(team,[])
    return MAXI(0,MAX_TEAM_SIZE-members.size())
func close_room() -> void:
    if connected: socket.close()
    connected = false
