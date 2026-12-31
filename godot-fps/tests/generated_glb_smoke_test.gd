extends SceneTree

const WeaponForge = preload("res://scripts/weapons/WeaponForge120.gd")
const Attachments = preload("res://scripts/weapons/AttachmentBuilder.gd")
const Catalog = preload("res://scripts/equipment/WeaponCatalog.gd")

func _initialize() -> void:
    call_deferred("_run")

func _run() -> void:
    var root := Node3D.new()
    get_root().add_child(root)
    var weapons: Array[Dictionary] = Catalog.all()
    if weapons.size() != 120:
        push_error("Expected 120 weapon catalogue entries")
        quit(1)
        return
    var required := 0
    for item in weapons:
        var wid := str(item.get("id", ""))
        var path := "res://assets/models/generated/" + wid + ".glb"
        if not ResourceLoader.exists(path):
            push_error("Missing generated weapon GLB: " + path)
            quit(1)
            return
        var model := WeaponForge.build(item)
        if not bool(model.get_meta("external_glb_model", false)):
            push_error("Weapon did not instantiate from GLB: " + wid)
            quit(1)
            return
        for kind in ["optic", "muzzle", "underbarrel", "magazine"]:
            var socket_name := "Socket_" + str(kind).capitalize()
            if model.get_node_or_null(socket_name) == null:
                push_error("Missing real attachment socket " + socket_name + " on " + wid)
                quit(1)
                return
            var variants := {"optic": 8, "muzzle": 6, "underbarrel": 6, "magazine": 5}
            for variant in range(variants[kind]):
                var mounted := Attachments.mount_attachment(model, kind, variant)
                if mounted == null or not bool(mounted.get_meta("external_glb_model", false)):
                    push_error("GLB attachment failed to mount: " + kind + "/" + str(variant))
                    quit(1)
                    return
                if not bool(mounted.get_meta("fit_valid", false)):
                    push_error("Attachment AABB fit failed: " + wid + "/" + kind + "/" + str(variant))
                    quit(1)
                    return
                var fit_min: Vector3 = mounted.get_meta("fit_aabb_min", Vector3.ZERO)
                var fit_max: Vector3 = mounted.get_meta("fit_aabb_max", Vector3.ZERO)
                if fit_max.x <= fit_min.x or fit_max.y <= fit_min.y or fit_max.z <= fit_min.z:
                    push_error("Attachment has a degenerate AABB: " + wid + "/" + kind + "/" + str(variant))
                    quit(1)
                    return
                required += 1
        root.add_child(model)
        model.queue_free()
    if required != 3000:
        push_error("Expected 3000 weapon-to-attachment compatibility mounts")
        quit(1)
        return
    print("BLACK TIDE GENERATED GLB AND SOCKET TESTS PASSED: 120 weapons, 25 attachment models, 3000 mounts")
    quit(0)
