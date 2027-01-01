extends SceneTree

var _pressed_count := 0
var _tab_change_count := 0
var _clicked_ids: Dictionary = {}
var _connected_actions := 0
var _excluded_transactions := 0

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
    await create_timer(8.0).timeout
    var total_tabs := 0
    for pass_index in range(24):
        var controls: Array[Node] = []
        _collect_controls(root, controls)
        var new_controls := 0
        for control in controls:
            if not is_instance_valid(control):
                continue
            var instance_id := control.get_instance_id()
            if _clicked_ids.has(instance_id):
                continue
            if control is BaseButton:
                var button := control as BaseButton
                if button.disabled or not button.is_visible_in_tree():
                    continue
                if _is_transaction_control(button):
                    _excluded_transactions += 1
                    _clicked_ids[instance_id] = true
                    continue
                _clicked_ids[instance_id] = true
                new_controls += 1
                if not button.get_signal_connection_list("pressed").is_empty():
                    _connected_actions += 1
                var probe := Callable(self, "_on_button_probe")
                button.pressed.connect(probe)
                button.emit_signal("pressed")
                await process_frame
                if is_instance_valid(button) and button.pressed.is_connected(probe):
                    button.pressed.disconnect(probe)
            elif control is TabBar:
                var tabs := control as TabBar
                if tabs.tab_count <= 1 or not tabs.is_visible_in_tree():
                    continue
                _clicked_ids[instance_id] = true
                new_controls += 1
                total_tabs += tabs.tab_count
                var probe := Callable(self, "_on_tab_probe")
                tabs.tab_changed.connect(probe)
                for tab_index in range(tabs.tab_count):
                    tabs.current_tab = tab_index
                    await process_frame
                if tabs.tab_changed.is_connected(probe):
                    tabs.tab_changed.disconnect(probe)
                if _tab_change_count == 0:
                    push_error("TabBar did not emit tab_changed: " + str(tabs.get_path()))
                    quit(1)
                    return
        if new_controls == 0:
            break
    if _pressed_count == 0 or _connected_actions == 0:
        push_error("BLACK TIDE click regression found no connected runtime button actions")
        quit(1)
        return
    print("BLACK TIDE FULL UI CLICK REGRESSION PASSED: %d button presses, %d connected actions, %d tab slots, %d protected purchase controls" % [_pressed_count, _connected_actions, total_tabs, _excluded_transactions])
    if is_instance_valid(instance):
        instance.queue_free()
    await process_frame
    quit(0)

func _collect_controls(node: Node, output: Array[Node]) -> void:
    if node is BaseButton or node is TabBar:
        output.append(node)
    for child in node.get_children():
        _collect_controls(child, output)

func _is_transaction_control(button: BaseButton) -> bool:
    var identity := str(button.name).to_lower()
    if button is Button:
        identity += " " + (button as Button).text.to_lower()
    for token in ["purchase", "buy", "checkout", "оплатить", "купить", "покупка", "real money", "реальные деньги"]:
        if identity.contains(token):
            return true
    return false

func _on_button_probe() -> void:
    _pressed_count += 1

func _on_tab_probe(_tab: int) -> void:
    _tab_change_count += 1
