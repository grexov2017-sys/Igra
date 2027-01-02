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
signal instant_respawn_requested(player_id: String)
signal extraction_state_changed(state: String, seconds_left: int)
signal loot_inventory_changed(player_id: String, inventory: Dictionary)

const MODES := ["team_deathmatch", "demolition", "free_for_all", "capture", "arms_race", "sniper_duel", "knife_fight", "shlyuz_extraction", "hardcore", "training"]
const MAPS := ["shlyuz", "harbor", "desert", "snow", "rooftops", "factory", "night_dock", "range", "bunker", "oil_rig", "monastery", "station", "jungle", "dam", "cyber_lab", "old_town", "airport", "chemical", "stadium", "sawmill", "citadel"]
const TEAM_SCORE_LIMIT := 50
const FFA_SCORE_LIMIT := 30
const ARMS_RACE_LEVELS := 12
const ARMS_RACE_WEAPONS := ["BT-AR01","BT-SMG01","BT-SG01","BT-MG01","BT-SR01","BT-PT01","BT-AR02","BT-SMG02","BT-SG02","BT-MG02","BT-SR02","BT-BL01"]
const CAPTURE_SCORE_LIMIT := 100
const CAPTURE_SCORE_PER_SECOND := 1.0
const WeaponCatalogScript = preload("res://scripts/weapons/WeaponCatalog.gd")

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
const KNIFE_SPEED_MULTIPLIER := 1.12
const KNIFE_SCORE_LIMIT := 30
const EXTRACTION_HOLD_SECONDS := 10.0
var extraction_hold_seconds := 0.0
var extraction_active := false
var extraction_zone_position := Vector3.ZERO
var extraction_carried_credits: Dictionary = {}
var extraction_carried_items: Dictionary = {}
var extraction_secured_inventory: Dictionary = {"credits":0,"items":[]}

func _ready() -> void:
    clock = Timer.new()
    clock.wait_time = 1.0
    clock.timeout.connect(_tick)
    add_child(clock)

func start_match(mode_id: String, map_id: String) -> void:
    mode = mode_id if MODES.has(mode_id) else "training"
    map = map_id if MAPS.has(map_id) else "shlyuz"
    seconds = 90 if mode == "demolition" else (180 if mode == "training" else (420 if mode == "shlyuz_extraction" else 300))
    team_a = 0
    team_b = 0
    rounds_a = 0
    rounds_b = 0
    round_number = 1
    match_resolved = false
    player_scores.clear()
    player_weapon_levels.clear()
    var progression := get_node_or_null("/root/BlackTide/ProgressionSystem")
    if progression and progression.has_method("begin_match"):
        progression.call("begin_match", map)
    extraction_hold_seconds = 0.0
    extraction_active = false
    extraction_carried_credits.clear()
    extraction_carried_items.clear()
    extraction_secured_inventory = {"credits":0,"items":[]}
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
    if mode == "shlyuz_extraction":
        var raid := get_node_or_null("/root/BlackTide/ShlyuzOpenWorld")
        extraction_zone_position = raid.global_position if is_instance_valid(raid) else Vector3.ZERO
    if mode == "knife_fight":
        _equip_knife_loadouts()
    var radio := get_node_or_null("/root/BlackTide/RadioVoiceManager")
    if radio:
        radio.announce("match_start")

func _process(delta: float) -> void:
    if mode == "shlyuz_extraction" and not match_resolved:
        _tick_extraction_hold(delta)
        return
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

func begin_bot_defuse(site: String) -> bool:
    if mode != "demolition" or match_resolved or bomb_state != "planted" or action_seconds > 0.0:
        return false
    bomb_site = "B" if site.to_upper() == "B" else "A"
    action_kind = "defuse"
    action_team = "blue"
    action_seconds = 5.0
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
    record_player_elimination(player_id, team, "blade" if mode == "knife_fight" else "rifle")

func record_player_elimination(player_id: String, team: String, weapon_class: String = "rifle", headshot: bool = false) -> void:
    if match_resolved or mode in ["demolition", "training", "shlyuz_extraction"] or player_id.strip_edges().is_empty():
        return
    if mode == "knife_fight":
        if weapon_class.to_lower() not in ["blade", "melee", "knife"]:
            return
        elimination_feed.emit(player_id, team, "blade", headshot)
        _record_progression_elimination(player_id, "blade", headshot)
        if team == "red":
            team_b += 1
        else:
            team_a += 1
        score_changed.emit(team_a, team_b)
        if maxi(team_a, team_b) >= KNIFE_SCORE_LIMIT:
            _finish_match("blue" if team_a > team_b else "red")
        else:
            instant_respawn_requested.emit(player_id)
        return
    if mode == "free_for_all":
        elimination_feed.emit(player_id, team, weapon_class, headshot)
        _record_progression_elimination(player_id, weapon_class, headshot)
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
        _record_progression_elimination(player_id, weapon_class, headshot)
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
    _record_progression_elimination(player_id, weapon_class, headshot)
    if team == "red":
        team_b += 1
    else:
        team_a += 1
    score_changed.emit(team_a, team_b)
    var target_score := 25 if mode == "sniper_duel" else TEAM_SCORE_LIMIT
    if maxi(team_a, team_b) >= target_score:
        _finish_match("blue" if team_a > team_b else "red")

func _record_progression_elimination(player_id: String, weapon_class: String, headshot: bool) -> void:
    var local_player_id := "local_player"
    var multiplayer_node := get_node_or_null("/root/BlackTide/MultiplayerMatchManager")
    if is_instance_valid(multiplayer_node):
        var cloud_player_id := str(multiplayer_node.get("player_id"))
        if not cloud_player_id.is_empty():
            local_player_id = cloud_player_id
    if player_id != "local_player" and player_id != local_player_id:
        return
    var progression := get_node_or_null("/root/BlackTide/ProgressionSystem")
    if progression and progression.has_method("record_kill"):
        progression.call("record_kill", weapon_class, headshot, false)

func get_damage_multiplier() -> float:
    return hardcore_damage_multiplier if mode == "hardcore" else 1.0

func _equip_knife_loadouts() -> void:
    var blade: Dictionary = WeaponCatalogScript.get_weapon("BT-BL01")
    var player := get_node_or_null("/root/BlackTide/Player")
    if is_instance_valid(player) and is_instance_valid(player.get("weapon")) and not blade.is_empty():
        player.weapon.call("equip_catalog_weapon", blade)
    for bot in get_tree().get_nodes_in_group("black_tide_bots"):
        if bot.has_method("set_knife_mode"):
            bot.call("set_knife_mode", true)

func can_use_firearms() -> bool:
    return mode != "knife_fight"

func can_use_grenades() -> bool:
    return mode != "knife_fight"

func get_movement_multiplier() -> float:
    return KNIFE_SPEED_MULTIPLIER if mode == "knife_fight" else 1.0

func add_extraction_loot(player_id: String, credits_amount: int, item_id: String = "") -> void:
    if mode != "shlyuz_extraction" or player_id.is_empty():
        return
    extraction_carried_credits[player_id] = int(extraction_carried_credits.get(player_id, 0)) + maxi(0, credits_amount)
    var items: Array = extraction_carried_items.get(player_id, [])
    if not item_id.is_empty():
        items.append(item_id)
    extraction_carried_items[player_id] = items
    loot_inventory_changed.emit(player_id, {"credits": extraction_carried_credits[player_id], "items": items.duplicate()})

func get_extraction_inventory(player_id: String) -> Dictionary:
    if match_resolved and player_id == "local_player" and not extraction_secured_inventory.is_empty():
        return extraction_secured_inventory.duplicate(true)
    var items: Array = extraction_carried_items.get(player_id, [])
    return {"credits": int(extraction_carried_credits.get(player_id, 0)), "items": items.duplicate()}

func drop_extraction_loot(player_id: String, at: Vector3) -> Dictionary:
    var dropped := get_extraction_inventory(player_id)
    extraction_carried_credits.erase(player_id)
    extraction_carried_items.erase(player_id)
    loot_inventory_changed.emit(player_id, {"credits": 0, "items": []})
    var raid := get_node_or_null("/root/BlackTide/ShlyuzOpenWorld")
    if is_instance_valid(raid) and raid.has_method("spawn_dropped_loot"):
        raid.call("spawn_dropped_loot", at, dropped)
    return dropped

func begin_extraction_hold(player_id: String) -> bool:
    if mode != "shlyuz_extraction" or match_resolved or extraction_active:
        return false
    var inventory := get_extraction_inventory(player_id)
    var carried_items: Array = inventory.get("items", [])
    if int(inventory.get("credits", 0)) <= 0 and carried_items.is_empty():
        return false
    extraction_active = true
    extraction_hold_seconds = EXTRACTION_HOLD_SECONDS
    extraction_state_changed.emit("holding", int(ceil(extraction_hold_seconds)))
    return true

func _tick_extraction_hold(delta: float) -> void:
    if not extraction_active:
        return
    var player := get_node_or_null("/root/BlackTide/Player")
    if not is_instance_valid(player) or player.global_position.distance_to(extraction_zone_position) > 4.5:
        extraction_active = false
        extraction_hold_seconds = 0.0
        extraction_state_changed.emit("interrupted", 0)
        return
    extraction_hold_seconds = maxf(0.0, extraction_hold_seconds - delta)
    extraction_state_changed.emit("holding", int(ceil(extraction_hold_seconds)))
    if extraction_hold_seconds <= 0.0:
        var inventory := get_extraction_inventory("local_player")
        extraction_secured_inventory = inventory.duplicate(true)
        var state := get_node_or_null("/root/BlackTideGameState")
        if is_instance_valid(state):
            state.call("add_currency", "credits", int(inventory.credits) + 500)
        extraction_carried_credits.erase("local_player")
        extraction_carried_items.erase("local_player")
        extraction_active = false
        extraction_state_changed.emit("complete", 0)
        _finish_match("blue")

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
    var progression := get_node_or_null("/root/BlackTide/ProgressionSystem")
    if progression and progression.has_method("award_match"):
        var local_won := winner == "blue" or winner == "local_player"
        var final_score := int(player_weapon_levels.get("local_player", 0)) if mode == "arms_race" else (int(player_scores.get("local_player", 0)) if mode == "free_for_all" else maxi(team_a, team_b))
        progression.call("award_match", progression.call("get_current_match_kills"), local_won, {"map": map, "mode": mode, "score": final_score})
    mode = "training"
