extends SceneTree

const WeaponScript = preload("res://scripts/weapons/WeaponSystem.gd")
const Catalog = preload("res://scripts/weapons/WeaponCatalog.gd")

func _initialize() -> void:
    call_deferred("_run")

func _run() -> void:
    var attachments: Array[Dictionary] = Catalog.attachments()
    _check(attachments.size() == 25, "Weapon catalog must expose all 25 attachment definitions")
    var weapon := WeaponScript.new()
    _check(weapon.has_method("equip_attachment_id"), "Weapon attachment equip API missing")
    _check(weapon.has_method("set_aiming"), "Optic ADS FOV integration missing")
    _check(weapon.has_method("set_ammo_type"), "Ammo type integration missing")
    _check(weapon.has_method("_recalculate_attachment_modifiers"), "Attachment stat aggregation missing")
    _check(weapon.attachment_modifiers.has("horizontal_recoil"), "Horizontal recoil modifier missing")
    _check(weapon.attachment_modifiers.has("rpm"), "Fire-rate modifier missing")
    _check(weapon.attachment_modifiers.has("armor_penetration"), "Armor penetration modifier missing")
    _check(weapon.set_ammo_type("armor_piercing"), "Armor piercing ammo type rejected")
    _check(not weapon.set_ammo_type("invalid"), "Unknown ammo type should be rejected")
    weapon.free()
    print("BLACK TIDE WEAPON ATTACHMENT REGRESSION TESTS PASSED")
    quit(0)

func _check(condition: bool, message: String) -> void:
    if not condition:
        push_error(message)
        quit(1)
