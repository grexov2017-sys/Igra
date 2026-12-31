extends SceneTree

const MultiplayerManager = preload("res://scripts/core/MultiplayerMatchManager.gd")

func _initialize() -> void:
    var manager := MultiplayerManager.new()
    manager.pending_match_events_path = "user://multiplayer_protocol_smoke_test.json"
    root.add_child(manager)
    manager.match_uuid = "smoke-test-match"
    manager.player_id = "smoke-test-user"

    manager.publish("respawn", {"position":[0.0,2.0,8.0]})
    assert(manager.player_event_queue.size() == 1, "Disconnected commands must be retained for replay")
    var queued: Dictionary = manager.player_event_queue[0]
    assert(str(queued.get("kind","")) == "respawn", "Respawn event kind must be preserved")
    assert(str(queued.get("player_id","")) == "smoke-test-user", "Player identity must be overwritten by the authenticated session")
    assert(int(queued.get("client_seq",0)) == 1, "The first queued command must receive sequence 1")
    assert(not str(queued.get("event_id","")).is_empty(), "Queued commands require an idempotency key")

    manager._schedule_reconnect()
    assert(bool(manager.get("reconnect_pending")), "Reconnect must be scheduled after a lost connection")
    assert(float(manager.get("reconnect_remaining")) > 0.0, "Reconnect must use a delayed retry")

    manager.close_room()
    assert(not bool(manager.get("reconnect_pending")), "Closing a room must cancel reconnect retries")
    assert(str(manager.get("match_uuid","")).is_empty(), "Closing a room must clear the active match")
    manager.queue_free()
    DirAccess.remove_absolute(ProjectSettings.globalize_path("user://multiplayer_protocol_smoke_test.json"))
    print("BLACK TIDE MULTIPLAYER QUEUE RECONNECT TESTS PASSED")
    quit()
