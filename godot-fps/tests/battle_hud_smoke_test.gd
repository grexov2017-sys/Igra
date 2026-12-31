extends SceneTree

const PlayerScript = preload("res://scripts/player/PlayerController.gd")
const MatchScript = preload("res://scripts/core/GameManager.gd")
const StoreScript = preload("res://scripts/store/StoreSystem.gd")
const VehiclesScript = preload("res://scripts/vehicles/VehicleManager.gd")
const HUDScript = preload("res://scripts/ui/BattleHUD.gd")

func _initialize() -> void:
    call_deferred("_run")

func _run() -> void:
    var game_root := Node3D.new()
    game_root.name = "BlackTide"
    root.add_child(game_root)

    var player := PlayerScript.new()
    player.name = "Player"
    game_root.add_child(player)

    var manager := MatchScript.new()
    manager.name = "GameManager"
    game_root.add_child(manager)

    var store := StoreScript.new()
    store.name = "StoreSystem"
    game_root.add_child(store)

    var vehicles := VehiclesScript.new()
    vehicles.name = "VehicleManager"
    game_root.add_child(vehicles)
    vehicles.setup(player)

    var hud := HUDScript.new()
    hud.name = "BattleHUD"
    game_root.add_child(hud)
    hud.setup(player, manager, store, vehicles)
    await process_frame

    for node_name in ["MatchScore", "AmmoCounter", "HealthArmor", "MovementPad", "FireButton", "AimButton", "ReloadButton", "JumpButton", "CrouchButton", "SwapWeaponButton", "GrenadeButton", "OperationsButton", "GPSButton"]:
        if hud.find_child(node_name, true, false) == null:
            push_error("Missing primary combat HUD control: " + node_name)
            quit(1)
            return

    var leaderboard := hud.find_child("ModeLeaderboard", true, false) as Label
    if leaderboard == null:
        push_error("Mode leaderboard label is missing")
        quit(1)
        return
    manager.mode = "free_for_all"
    manager.player_scores = {"alpha":3,"bravo":2}
    hud._update_mode_leaderboard()
    if not leaderboard.visible or not leaderboard.text.contains("alpha"):
        push_error("FFA leaderboard did not display individual player standings")
        quit(1)
        return
    manager.mode = "team_deathmatch"
    hud._update_mode_leaderboard()
    if leaderboard.visible:
        push_error("Individual leaderboard must be hidden in team modes")
        quit(1)
        return

    var movement_pad := hud.find_child("MovementPad", true, false) as GridContainer
    if movement_pad == null or movement_pad.get_child_count() != 9:
        push_error("Mobile movement pad is not arranged as a compact directional cluster")
        quit(1)
        return

    hud._open_operations()
    await process_frame
    if not is_instance_valid(hud.operations_dialog):
        push_error("Secondary operations menu did not open")
        quit(1)
        return
    var operations_grid := hud.operations_dialog.find_child("OperationsGrid", true, false) as GridContainer
    if operations_grid == null or operations_grid.get_child_count() < 16:
        push_error("Secondary actions are not available in the operations menu")
        quit(1)
        return

    print("BLACK TIDE MOBILE BATTLE HUD TESTS PASSED")
    game_root.queue_free()
    await process_frame
    quit(0)
