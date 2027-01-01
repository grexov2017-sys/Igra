extends Node
class_name BlackTideMatch

signal score_changed(a: int, b: int)
signal player_score_changed(scores: Dictionary)
signal elimination_feed(killer_id: String, team: String, weapon_class: String, headshot: bool)
signal arms_race_weapon_changed(player_id: String, weapon_id: String, level: int)
signal time_changed(seconds: int)
signal bomb_state_changed(state: String, seconds: int)
signal objective_changed(owner: String, progress: float)
signal round_finished(winner: String, rounds_a: int, rounds_b: int)
signal match_finished(winner: String, rounds_a: int, rounds_b: int)

const MODES := ["team_deathmatch", "demolition", "free_for_all", "capture", "arms_race", "sniper_duel", "hardcore", "training"]
const MAPS := ["shlyuz", "harbor", "desert", "snow", "rooftops", "factory", "night_dock", "range", "bunker", "oil_rig", "monastery", "station", "jungle", "dam", "cyber_lab", "old_town", "airport", "chemical", "stadium", "sawmill", "citadel"]
const TEAM_SCORE_LIMIT := 50
const FFA_SCORE_LIMIT := 30
const ARMS_RACE_LEVELS := 12
const ARMS_RACE_WEAPONS := ["BT-AR01","BT-SMG01","BT-SG01","BT-MG01","BT-SR01","BT-PT01","BT-AR02","BT-SMG02","BT-SG02","BT-MG02","BT-SR02","BT-BL01"]
const CAPTURE_SCORE_LIMIT := 100
const CAPTURE_SCORE_PER_SECOND := 1.0

var mode := "team_deathmatch"
var map := "shlyuz"
var seconds := 300
var team_a := 0
var team_b := 0
var rounds_a := 0
var rounds_b := 0
var round_number := 1
var bomb_state := "idle"
var bomb_site := "A"
var bomb_seconds := 0.0
var action_seconds := 0.0
var action_kind := ""
var action_team := "blue"
var match_resolved := false
var clock: Timer
var player_scores: Dictionary = {}
var player_weapon_levels: Dictionary = {}
var capture_owner := "neutral"
var capture_progress := 0.0
var capture_contested := false
var hardcore_damage_multiplier := 1.65

func _ready() -> void:
    clock = Timer.new()
    clock.wait_time = 1.0
    clock.timeout.connect(_tick)
    add_child(clock)

func start_match(mode_id: String, map_id: String) -> void:
    mode = mode_id if MODES.has(mode_id) else "training"
    map = map_id if MAPS.has(map_id) else "shlyuz"
    seconds = 90 if mode == "demolition" else (180 if mode == "training" else 300)
    team_a = 0
    team_b = 0
    rounds_a = 0
    rounds_b = 0
    round_number = 1
    match_resolved = false
    player_scores.clear()
    player_weapon_levels.clear()
    capture_owner = "neutral"
    capture_progress = 0.0
    capture_contested = false
    bomb_state = "idle"
    bomb_seconds = 0.0
    action_seconds = 0.0
    action_kind = ""
    action_team = "blue"
    score_changed.emit(0, 0)
    player_score_changed.emit({})
    objective_changed.emit(capture_owner, capture_progress)
    if mode == "demolition":
        _start_round()
    elif mode != "training":
        clock.start()
    var radio := get_node_or_null("/root/BlackTide/RadioVoiceManager")
    if radio:
        radio.announce("match_start")

func _process(delta: float) -> void:
    if mode != "demolition" or match_resolved:
        return
    if action_seconds > 0.0:
        action_seconds -= delta
        if action_seconds <= 0.0:
            var completed_action := action_kind
            var completed_team := action_team
            action_kind = ""
            if completed_action == "plant":
                bomb_state = "planted"
                bomb_seconds = 35.0
                var multiplayer_node := get_node_or_null("/root/BlackTide/MultiplayerMatchManager")
                if multiplayer_node:
                    multiplayer_node.call("publish", "bomb_plant", {"site": bomb_site, "seconds": 35})
                var radio := get_node_or_null("/root/BlackTide/RadioVoiceManager")
                if radio:
                    radio.announce("bomb_b" if bomb_site == "B" else "bomb_a")
            elif completed_action == "defuse":
                bomb_state = "defused"
                var multiplayer_node := get_node_or_null("/root/BlackTide/MultiplayerMatchManager")
                if multiplayer_node:
                    multiplayer_node.call("publish", "bomb_defuse", {"site": bomb_site})
                _finish_round(completed_team)
            bomb_state_changed.emit(bomb_state, int(bomb_seconds))
    elif bomb_state == "planted":
        bomb_seconds = maxf(0.0, bomb_seconds - delta)
        bomb_state_changed.emit(bomb_state, int(ceil(bomb_seconds)))
        if bomb_seconds <= 0.0:
            _finish_round("red")

func _start_round() -> void:
    bomb_state = "idle"
    bomb_seconds = 45.0
    action_seconds = 0.0
    action_kind = ""
    action_team = "blue"
    seconds = 90
    bomb_state_changed.emit(bomb_state, seconds)
    clock.start()

func interact_bomb() -> String:
    if mode != "demolition":
        return "Режим бомбы не активен"
    if match_resolved:
        return "Матч уже завершён"
    var player := get_node_or_null("/root/BlackTide/Player")
    var site_position := Vector3(-32, 0, -16) if bomb_site == "A" else Vector3(32, 0, -16)
    if is_instance_valid(player) and player.global_position.distance_to(site_position) > 8.0:
        return "Подойдите ближе к точке " + bomb_site
    if bomb_state == "idle" and action_seconds <= 0.0:
        action_kind = "plant"
        action_team = "blue"
        action_seconds = 4.0
        return "Установка на точке " + bomb_site
    if bomb_state == "planted" and action_seconds <= 0.0:
        action_kind = "defuse"
        action_team = "blue"
        action_seconds = 6.0
        var radio := get_node_or_null("/root/BlackTide/RadioVoiceManager")
        if radio:
            radio.announce("defuse")
        return "Обезвреживание..."
    return "Действие недоступно"

func select_bomb_site(site: String) -> void:
    bomb_site = "B" if site.to_upper() == "B" else "A"

func begin_bot_plant(site: String) -> bool:
    if mode != "demolition" or match_resolved or bomb_state != "idle" or action_seconds > 0.0:
        return false
    bomb_site = "B" if site.to_upper() == "B" else "A"
    action_kind = "plant"
    action_team = "red"
    action_seconds = 4.0
    return true

func apply_remote_bomb_event(kind: String, site: String, remaining_seconds: int = 35) -> void:
    bomb_site = "B" if site.to_upper() == "B" else "A"
    if kind == "bomb_plant":
        bomb_state = "planted"
        bomb_seconds = clampf(float(remaining_seconds), 1.0, 90.0)
    elif kind == "bomb_defuse":
        bomb_state = "defused"
        bomb_seconds = 0.0
    bomb_state_changed.emit(bomb_state, int(bomb_seconds))

func rollback_bomb_action(kind: String) -> void:
    if kind == "bomb_plant":
        bomb_state = "idle"
        bomb_seconds = 45.0
    elif kind == "bomb_defuse":
        bomb_state = "planted"
        bomb_seconds = maxf(1.0, bomb_seconds)
    action_seconds = 0.0
    action_kind = ""
    bomb_state_changed.emit(bomb_state, int(bomb_seconds))

func _tick() -> void:
    if match_resolved:
        clock.stop()
        return
    seconds = maxi(0, seconds - 1)
    time_changed.emit(seconds)
    if seconds == 30:
        var audio := get_node_or_null("/root/BlackTide/AudioManager")
        if audio:
            audio.set_combat_intensity(1)
    if mode == "capture":
        _tick_capture()
    elif mode == "demolition":
        if bomb_state == "idle" and seconds == 0:
            _finish_round("red")
    elif seconds == 0:
        _finish_by_score()

func _tick_capture() -> void:
    if capture_owner == "blue" and not capture_contested:
        team_a += int(CAPTURE_SCORE_PER_SECOND)
    elif capture_owner == "red" and not capture_contested:
        team_b += int(CAPTURE_SCORE_PER_SECOND)
    score_changed.emit(team_a, team_b)
    if team_a >= CAPTURE_SCORE_LIMIT or team_b >= CAPTURE_SCORE_LIMIT:
        _finish_match("blue" if team_a > team_b else "red")

func set_capture_state(owner: String, progress: float, contested: bool = false) -> void:
    if mode != "capture" or match_resolved:
        return
    capture_owner = owner if owner in ["blue", "red"] else "neutral"
    capture_progress = clampf(progress, 0.0, 100.0)
    capture_contested = contested
    objective_changed.emit(capture_owner, capture_progress)

func record_elimination(team: String) -> void:
    var player_id := "local_player" if team != "red" else "local_opponent"
    record_player_elimination(player_id, team, "rifle")

func record_player_elimination(player_id: String, team: String, weapon_class: String = "rifle", headshot: bool = false) -> void:
    if match_resolved or mode in ["demolition", "training"] or player_id.strip_edges().is_empty():
        return
    if mode == "free_for_all":
        elimination_feed.emit(player_id, team, weapon_class, headshot)
        player_scores[player_id] = int(player_scores.get(player_id, 0)) + 1
        player_score_changed.emit(player_scores.duplicate(true))
        if int(player_scores[player_id]) >= FFA_SCORE_LIMIT:
            _finish_match(player_id)
        return
    if mode == "arms_race":
        var current_level := int(player_weapon_levels.get(player_id, 0))
        if current_level >= ARMS_RACE_LEVELS:
            return
        if current_level == ARMS_RACE_LEVELS - 1 and weapon_class.to_lower() not in ["blade", "melee"]:
            return
        elimination_feed.emit(player_id, team, weapon_class, headshot)
        var next_level := current_level + 1
        player_weapon_levels[player_id] = next_level
        if next_level < ARMS_RACE_LEVELS:
            arms_race_weapon_changed.emit(player_id, str(ARMS_RACE_WEAPONS[next_level]), next_level)
        player_score_changed.emit(player_weapon_levels.duplicate(true))
        if next_level >= ARMS_RACE_LEVELS:
            _finish_match(player_id)
        return
    if mode == "sniper_duel" and weapon_class.to_lower() not in ["sniper", "sniper_rifle"]:
        return
    elimination_feed.emit(player_id, team, weapon_class, headshot)
    if team == "red":
        team_b += 1
    else:
        team_a += 1
    score_changed.emit(team_a, team_b)
    var target_score := 25 if mode == "sniper_duel" else TEAM_SCORE_LIMIT
    if maxi(team_a, team_b) >= target_score:
        _finish_match("blue" if team_a > team_b else "red")

func get_damage_multiplier() -> float:
    return hardcore_damage_multiplier if mode == "hardcore" else 1.0

func get_player_standings() -> Array[Dictionary]:
    var source: Dictionary = player_weapon_levels if mode == "arms_race" else player_scores
    var standings: Array[Dictionary] = []
    for player_id in source:
        standings.append({"player_id":str(player_id),"score":int(source[player_id])})
    standings.sort_custom(func(a: Dictionary, b: Dictionary) -> bool:
        if int(a.score) == int(b.score):
            return str(a.player_id) < str(b.player_id)
        return int(a.score) > int(b.score)
    )
    return standings

func _winner_from_individual_scores(source: Dictionary) -> String:
    var best_id := ""
    var best_score := -1
    var tied := false
    for player_id in source:
        var score := int(source[player_id])
        if score > best_score:
            best_score = score
            best_id = str(player_id)
            tied = false
        elif score == best_score:
            tied = true
    return "draw" if best_id.is_empty() or tied else best_id

func _finish_by_score() -> void:
    if mode == "free_for_all":
        _finish_match(_winner_from_individual_scores(player_scores))
        return
    if mode == "arms_race":
        _finish_match(_winner_from_individual_scores(player_weapon_levels))
        return
    _finish_match("blue" if team_a > team_b else ("red" if team_b > team_a else "draw"))

func _finish_round(winner: String) -> void:
    if match_resolved:
        return
    clock.stop()
    if winner == "blue":
        rounds_a += 1
    else:
        rounds_b += 1
    bomb_state = "round_over"
    round_finished.emit(winner, rounds_a, rounds_b)
    score_changed.emit(rounds_a, rounds_b)
    var radio := get_node_or_null("/root/BlackTide/RadioVoiceManager")
    if radio:
        radio.announce("victory" if winner == "blue" else "enemy_down")
    if rounds_a >= 5 or rounds_b >= 5:
        _finish_match(winner)
        return
    round_number += 1
    await get_tree().create_timer(3.0).timeout
    if not match_resolved:
        _start_round()

func get_time_label() -> String:
    return "%02d:%02d" % [seconds / 60, seconds % 60]

func _finish_match(winner: String) -> void:
    if match_resolved:
        return
    match_resolved = true
    clock.stop()
    match_finished.emit(winner, rounds_a, rounds_b)
    mode = "training"
