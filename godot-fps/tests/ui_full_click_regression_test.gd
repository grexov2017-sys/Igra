extends SceneTree

var _pressed_count := 0
var _tab_change_count := 0
var _clicked_paths: Array[String] = []

func _initialize() -> void:
    call_deferred("_run")

func _run() -> void:
    var scene := load("res://scenes/boot_loading.tscn") as PackedScene
    if scene == null:
        push_error("BLACK TIDE click regression could not load boot scene")
        quit(1)
        return
    var instance := scene.instantiate()
    root.add_child(instance)
    for frame in range(90):
        await process_frame
        if frame % 15 == 0:
            await process_frame
    var controls: Array[Node] = []
    _collect_controls(root, controls)
    var button_total := 0
    var connected_buttons := 0
    var tab_total := 0
    for control in controls:
        if not is_instance_valid(control):
            continue
        if control is BaseButton:
            var button := control as BaseButton
            if button.disabled:
                continue
            button_total += 1
            var connections := button.get_signal_connection_list("pressed")
            if not connections.is_empty():
                connected_buttons += 1
            var probe := Callable(self, "_on_button_probe")
            button.pressed.connect(probe)
            _clicked_paths.append(str(button.get_path()))
            button.emit_signal("pressed")
            if is_instance_valid(button) and button.pressed.is_connected(probe):
                button.pressed.disconnect(probe)
            await process_frame
        elif control is TabBar:
            var tabs := control as TabBar
            if tabs.tab_count > 1:
                tab_total += tabs.tab_count
                var previous := tabs.current_tab
                var probe := Callable(self, "_on_tab_probe")
                tabs.tab_changed.connect(probe)
                for tab_index in range(tabs.tab_count):
                    tabs.current_tab = tab_index
                    await process_frame
                if tabs.current_tab != tabs.tab_count - 1:
                    push_error("TabBar failed to select its final tab: " + str(tabs.get_path()))
                    quit(1)
                    return
                if tabs.tab_changed.is_connected(probe):
                    tabs.tab_changed.disconnect(probe)
                if previous != tabs.current_tab and _tab_change_count == 0:
                    push_error("TabBar did not emit tab_changed: " + str(tabs.get_path()))
                    quit(1)
                    return
    if button_total == 0:
        push_error("BLACK TIDE click regression found no runtime buttons")
        quit(1)
        return
    if _pressed_count != button_total:
        push_error("Not every runtime button emitted pressed: " + str(_pressed_count) + "/" + str(button_total))
        quit(1)
        return
    print("BLACK TIDE FULL UI CLICK REGRESSION PASSED: %d buttons, %d connected actions, %d tabs" % [button_total, connected_buttons, tab_total])
    instance.queue_free()
    await process_frame
    quit(0)

func _collect_controls(node: Node, output: Array[Node]) -> void:
    if node is BaseButton or node is TabBar:
        output.append(node)
    for child in node.get_children():
        _collect_controls(child, output)

func _on_button_probe() -> void:
    _pressed_count += 1

func _on_tab_probe(_tab: int) -> void:
    _tab_change_count += 1
