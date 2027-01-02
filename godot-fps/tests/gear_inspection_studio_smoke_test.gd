extends SceneTree

const Studio = preload("res://scripts/ui/GearInspectionStudio3D.gd")

func _initialize() -> void:
    call_deferred("_run")

func _run() -> void:
    var studio = Studio.new()
    root.add_child(studio)
    await process_frame
    var failures := 0
    for category in Studio.CATEGORY_IDS:
        studio._select_category(category)
        await process_frame
        if studio.current_items.is_empty():
            push_error("3D gear studio category is empty: " + category)
            failures += 1
            continue
        studio._select_item(0)
        await process_frame
        if studio.pivot.get_child_count() == 0:
            push_error("3D gear studio failed to create a model for: " + category)
            failures += 1
    studio.queue_free()
    if failures == 0:
        print("BLACK TIDE 3D GEAR INSPECTION STUDIO TESTS PASSED")
        quit(0)
    else:
        quit(1)
