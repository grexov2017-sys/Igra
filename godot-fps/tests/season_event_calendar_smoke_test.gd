extends SceneTree

const SeasonEvents = preload("res://scripts/core/SeasonEventManager.gd")

func _initialize() -> void:
    _check(2021,1,1,"2020-W53")
    _check(2021,1,3,"2020-W53")
    _check(2021,1,4,"2021-W01")
    _check(2021,1,10,"2021-W01")
    _check(2027,1,3,"2026-W53")
    _check(2021,1,11,"2021-W02")
    _check(2026,12,31,"2026-W53")
    _check(2027,1,1,"2026-W53")
    _check(2027,1,4,"2027-W01")
    print("BLACK TIDE ISO SEASON CALENDAR TESTS PASSED")
    quit(0)

func _check(year: int, month: int, day: int, expected: String) -> void:
    var actual := SeasonEvents._iso_week_key(year,month,day)
    assert(actual == expected,"ISO week mismatch for %04d-%02d-%02d: expected %s, got %s" % [year,month,day,expected,actual])
