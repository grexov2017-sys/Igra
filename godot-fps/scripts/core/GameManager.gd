extends Node
class_name BlackTideMatch
signal score_changed(a: int,b: int)
signal time_changed(seconds: int)
signal bomb_state_changed(state: String,seconds: int)
signal round_finished(winner: String,rounds_a: int,rounds_b: int)
signal match_finished(winner: String,rounds_a: int,rounds_b: int)
const MODES=["team_deathmatch","demolition","free_for_all","capture","arms_race","sniper_duel","hardcore","training"]
const MAPS=["shlyuz","harbor","desert","snow","rooftops","factory","night_dock","range","bunker","oil_rig","monastery","station","jungle","dam","cyber_lab","old_town","airport","chemical","stadium","sawmill","citadel"]
var mode="team_deathmatch"
var map="shlyuz"
var seconds=300
var team_a=0
var team_b=0
var rounds_a=0
var rounds_b=0
var round_number=1
var bomb_state="idle"
var bomb_site="A"
var bomb_seconds=0.0
var action_seconds=0.0
var action_kind=""
var match_resolved := false
var clock: Timer
func _ready() -> void:
    clock=Timer.new()
    clock.wait_time=1
    clock.timeout.connect(_tick)
    add_child(clock)
func start_match(mode_id: String,map_id: String) -> void:
    mode=mode_id if MODES.has(mode_id) else "training"
    map=map_id if MAPS.has(map_id) else "shlyuz"
    seconds=90 if mode=="demolition" else 300
    team_a=0
    team_b=0
    rounds_a=0
    rounds_b=0
    round_number=1
    match_resolved = false
    score_changed.emit(0,0)
    if mode=="demolition": _start_round()
    else: clock.start()
    var radio=get_node_or_null("/root/BlackTide/RadioVoiceManager")
    if radio: radio.announce("match_start")
func _start_round() -> void:
    bomb_state="idle"
    bomb_seconds=45
    action_seconds=0
    action_kind=""
    seconds=90
    bomb_state_changed.emit(bomb_state,seconds)
    clock.start()
func _process(delta: float) -> void:
    if mode!="demolition": return
    if action_seconds>0:
        action_seconds-=delta
        if action_seconds<=0:
            if action_kind=="plant":
                bomb_state="planted"
                bomb_seconds=35
                var multiplayer_node := get_node_or_null("/root/BlackTide/MultiplayerMatchManager")
                if multiplayer_node:
                    multiplayer_node.call("publish","bomb_plant",{"site":bomb_site,"seconds":35})
                var radio=get_node_or_null("/root/BlackTide/RadioVoiceManager")
                if radio: radio.announce("bomb_b" if bomb_site=="B" else "bomb_a")
            elif action_kind=="defuse":
                bomb_state="defused"
                var multiplayer_node := get_node_or_null("/root/BlackTide/MultiplayerMatchManager")
                if multiplayer_node:
                    multiplayer_node.call("publish","bomb_defuse",{"site":bomb_site})
                _finish_round("blue")
            action_kind=""
            bomb_state_changed.emit(bomb_state,int(bomb_seconds))
    elif bomb_state=="planted":
        bomb_seconds-=delta
        bomb_state_changed.emit(bomb_state,int(maxf(0,bomb_seconds)))
        if bomb_seconds<=0: _finish_round("red")
func interact_bomb() -> String:
    if mode!="demolition": return "Режим бомбы не активен"
    var player=get_node_or_null("/root/BlackTide/Player")
    var site_position=Vector3(-32,0,-16) if bomb_site=="A" else Vector3(32,0,-16)
    if is_instance_valid(player) and player.global_position.distance_to(site_position)>8.0: return "Подойдите ближе к точке "+bomb_site
    if bomb_state=="idle" and action_seconds<=0:
        action_kind="plant"
        action_seconds=4
        return "Установка на точке "+bomb_site
    if bomb_state=="planted" and action_seconds<=0:
        action_kind="defuse"
        action_seconds=6
        var radio=get_node_or_null("/root/BlackTide/RadioVoiceManager")
        if radio: radio.announce("defuse")
        return "Обезвреживание..."
    return "Действие недоступно"
func select_bomb_site(site: String) -> void:
    bomb_site="B" if site.to_upper()=="B" else "A"

func apply_remote_bomb_event(kind: String, site: String, remaining_seconds: int = 35) -> void:
    bomb_site = "B" if site.to_upper()=="B" else "A"
    if kind == "bomb_plant":
        bomb_state = "planted"
        bomb_seconds = remaining_seconds
    elif kind == "bomb_defuse":
        bomb_state = "defused"
        bomb_seconds = 0.0
    bomb_state_changed.emit(bomb_state,int(bomb_seconds))

func rollback_bomb_action(kind: String) -> void:
    if kind == "bomb_plant":
        bomb_state = "idle"
        bomb_seconds = 45.0
    elif kind == "bomb_defuse":
        bomb_state = "planted"
        bomb_seconds = maxf(1.0,bomb_seconds)
    action_seconds = 0.0
    action_kind = ""
    bomb_state_changed.emit(bomb_state,int(bomb_seconds))
func _tick() -> void:
    seconds=maxi(0,seconds-1)
    time_changed.emit(seconds)
    if seconds==30:
        var audio=get_node_or_null("/root/BlackTide/AudioManager")
        if audio: audio.set_combat_intensity(1)
    if mode=="demolition" and bomb_state=="idle" and seconds==0:
        _finish_round("red")
    elif mode!="demolition" and seconds==0:
        _finish_match("blue" if team_a >= team_b else "red")

func record_elimination(team: String) -> void:
    if match_resolved or mode == "demolition":
        return
    if team == "red":
        team_b += 1
    else:
        team_a += 1
    score_changed.emit(team_a,team_b)
    var target_score := 30 if mode == "free_for_all" else 50
    if maxi(team_a,team_b) >= target_score:
        _finish_match("blue" if team_a > team_b else "red")
func _finish_round(winner: String) -> void:
    clock.stop()
    if winner=="blue": rounds_a+=1
    else: rounds_b+=1
    bomb_state="round_over"
    round_finished.emit(winner,rounds_a,rounds_b)
    score_changed.emit(rounds_a,rounds_b)
    var radio=get_node_or_null("/root/BlackTide/RadioVoiceManager")
    if radio: radio.announce("victory" if winner=="blue" else "enemy_down")
    if rounds_a>=5 or rounds_b>=5:
        _finish_match(winner)
        return
    round_number+=1
    await get_tree().create_timer(3).timeout
    _start_round()
func get_time_label() -> String:
    return "%02d:%02d" % [seconds/60,seconds%60]

func _finish_match(winner: String) -> void:
    if match_resolved:
        return
    match_resolved = true
    clock.stop()
    match_finished.emit(winner,rounds_a,rounds_b)
    mode = "training"
