extends SceneTree

const BattlePassScript = preload("res://scripts/ui/BattlePassMenu.gd")

func _initialize() -> void:
    call_deferred("_run")

func _run() -> void:
    var menu := BattlePassScript.new()
    root.add_child(menu)
    menu.xp = 0
    menu.premium = false
    menu.claimed.clear()
    menu.challenges.clear()
    menu.add_match_xp(2000)
    _check(menu.level() == 3, "Battle Pass XP should advance two tiers")
    var tiers: Array = menu.get("tiers")
    _check(tiers.size() >= 35 and str(tiers[34].get("free","")) == "Чертёж сезона 01", "Winter/Ice Assault pass must expose the season blueprint at free tier 35")
    var reward: Dictionary = await menu.claim(1, false)
    _check(bool(reward.get("ok", false)), "Unlocked free reward should be claimable")
    _check(menu.claimed.has(10), "Claimed free reward should be recorded")
    var duplicate: Dictionary = await menu.claim(1, false)
    _check(not bool(duplicate.get("ok", false)), "A tier reward must not be claimable twice")
    _check(menu.has_method("_sync_cloud_pass"), "Cloud Battle Pass snapshot integration is missing")
    _check(menu.has_method("open_menu"), "Full-screen Battle Pass screen entry point is missing")
    menu.open_menu()
    _check(menu.get("active_dialog") is Control, "Battle Pass must open a full-screen Control root")
    _check((menu.get("active_dialog") as Control).name == "BattlePassExclusiveScreen", "Battle Pass exclusive screen root is missing")
    menu.close_menu()
    _check(menu.get("active_dialog") == null, "Battle Pass should start without a modal dialog")
    _check(menu.get("active_dialog") == null, "Battle Pass should not instantiate AcceptDialog")
    _check(menu.has_method("_on_claim_challenge_pressed"), "Season challenge claim integration is missing")
    _check(menu.has_method("_apply_cloud_wallet"), "Authoritative wallet reconciliation is missing")
    menu.queue_free()
    print("BLACK TIDE BATTLE PASS AND SEASON CHALLENGE UI TESTS PASSED")
    quit(0)

func _check(condition: bool, message: String) -> void:
    if not condition:
        push_error(message)
        quit(1)
