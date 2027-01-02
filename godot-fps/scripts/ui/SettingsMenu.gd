extends CanvasLayer
class_name BlackTideSettingsMenu
const ThemeHelper = preload("res://scripts/ui/ThemeHelper.gd")

const CONFIG_PATH := "user://settings.cfg"
var config := ConfigFile.new()
var panel: PanelContainer
var tabs: TabContainer
var status_label: Label
var player: BlackTidePlayer
var visible_menu := false
var locale := "ru"

func _ready() -> void:
    layer = 120
    _load_settings()
    BlackTideLocalization.set_language(str(config.get_value("language","ui","ru")))
    _build()
    ThemeHelper.apply_to_screen(self)
    visible = false

func open_for(target: BlackTidePlayer = null) -> void:
    player = target
    visible_menu = true
    visible = true
    get_tree().paused = true
    process_mode = Node.PROCESS_MODE_ALWAYS

func close_menu() -> void:
    visible_menu = false
    visible = false
    get_tree().paused = false

func _load_settings() -> void:
    config.load(CONFIG_PATH)
    if not config.has_section("control"):
        config.set_value("control", "auto_fire", false)
        config.set_value("control", "ads_mode", "hold")
        config.set_value("control", "sensitivity", 50)
    if not config.has_section("media"):
        config.set_value("media", "quality", "high")
        config.set_value("media", "fps", 60)
        config.set_value("media", "fov", 78)
        config.set_value("media", "music", 80)
        config.set_value("media", "sfx", 85)
        config.set_value("media", "voice", 90)
    if not config.has_section("language"):
        config.set_value("language", "ui", "ru")
        config.set_value("language", "voice", "ru")
    _save()

func _save() -> void:
    config.save(CONFIG_PATH)
    _apply_settings()

func _build() -> void:
    var shade := ColorRect.new()
    shade.color = Color(0.01, 0.025, 0.045, 0.88)
    shade.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    add_child(shade)
    panel = PanelContainer.new()
    panel.anchor_left = 0.055
    panel.anchor_top = 0.045
    panel.anchor_right = 0.945
    panel.anchor_bottom = 0.955
    add_child(panel)
    var skin := StyleBoxFlat.new()
    skin.bg_color = Color(0.035, 0.065, 0.095, 0.96)
    skin.border_color = Color(0.15, 0.48, 0.61, 0.95)
    skin.set_border_width_all(2)
    skin.set_corner_radius_all(22)
    panel.add_theme_stylebox_override("panel", skin)
    var root := VBoxContainer.new()
    root.add_theme_constant_override("separation", 10)
    panel.add_child(root)
    var header := HBoxContainer.new()
    root.add_child(header)
    var heading := Label.new()
    heading.text = "BLACK TIDE  /  НАСТРОЙКИ"
    heading.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    heading.add_theme_font_size_override("font_size", 22)
    header.add_child(heading)
    _button(header, "✕", close_menu)
    tabs = TabContainer.new()
    tabs.size_flags_vertical = Control.SIZE_EXPAND_FILL
    root.add_child(tabs)
    _build_controls_tab()
    _build_media_tab()
    _build_language_tab()
    _build_account_tab()
    var footer := HBoxContainer.new()
    root.add_child(footer)
    status_label = Label.new()
    status_label.text = "ВСЕ НАСТРОЙКИ СОХРАНЯЮТСЯ АВТОМАТИЧЕСКИ"
    status_label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    status_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
    footer.add_child(status_label)
    _button(footer, "ПО УМОЛЧАНИЮ", _defaults)

func _page(name: String) -> VBoxContainer:
    var scroll := ScrollContainer.new()
    scroll.name = name
    scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
    tabs.add_child(scroll)
    var content := VBoxContainer.new()
    content.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    content.add_theme_constant_override("separation", 8)
    scroll.add_child(content)
    return content

func _build_controls_tab() -> void:
    var page := _page("УПРАВЛЕНИЕ")
    _toggle(page, "Автоматическая стрельба", "auto_fire", false, ["ВЫКЛ", "ВКЛ"])
    _toggle(page, "Режим прицеливания ADS", "ads_mode", true, ["ЗАЖАТЬ", "НАЖАТЬ"])
    _slider(page, "Чувствительность", "sensitivity", 1, 100, 50)
    _button(page, "КАСТОМИЗАЦИЯ УПРАВЛЕНИЯ", _open_hud_editor)
    _button(page, "КАСТОМИЗАЦИЯ ПРИЦЕЛА", _open_crosshair_editor)

func _build_media_tab() -> void:
    var page := _page("МЕДИА")
    _choice(page, "Качество графики", "quality", ["low", "medium", "high", "ultra"], ["НИЗКОЕ", "СРЕДНЕЕ", "ВЫСОКОЕ", "УЛЬТРА"])
    _choice(page, "Частота кадров", "fps", ["30", "60", "120"], ["30 FPS", "60 FPS", "120 FPS"])
    _slider(page, "Угол обзора FOV", "fov", 50, 95, 78)
    _slider(page, "Музыка", "music", 0, 100, 80)
    _slider(page, "Эффекты", "sfx", 0, 100, 85)
    _slider(page, "Голос / радио", "voice", 0, 100, 90)

func _build_language_tab() -> void:
    var page := _page("ЯЗЫК")
    _choice(page, "Язык интерфейса", "ui_language", ["ru", "en"], ["Русский", "English"])
    _choice(page, "Язык радио", "voice_language", ["ru", "en"], ["Русский", "English"])
    var note := Label.new()
    note.text = "Дополнительные языки: Deutsch, Français, Español, Português, 日本語 — подготовлены для последующего заполнения переводов."
    note.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
    page.add_child(note)

func _build_account_tab() -> void:
    var page := _page("УЧЕТНАЯ ЗАПИСЬ")
    var id := _player_id()
    _label(page, "Основной профиль: ГОСТЬ  ·  Локальный профиль")
    _label(page, "PLAYER ID: " + id)
    _button(page, "ПРИВЯЗАТЬ / СМЕНИТЬ НИК", _nickname_dialog)
    _label(page, "Резервная привязка: Email / Игровой ID")
    _button(page, "ПОДКЛЮЧИТЬ РЕЗЕРВНУЮ ПРИВЯЗКУ", func(): _notice("Для облачной привязки требуется вход через настроенный AuthAdapter."))
    _button(page, "ОТЧЁТ ОШИБКЕ", _copy_diagnostics)
    var legal := VBoxContainer.new()
    legal.add_theme_constant_override("separation", 6)
    page.add_child(legal)
    _button(legal, "ПОЛИТИКА КОНФИДЕНЦИАЛЬНОСТИ", func(): _show_legal_document("res://legal/PRIVACY_POLICY_RU.txt", "ПОЛИТИКА КОНФИДЕНЦИАЛЬНОСТИ"))
    _button(legal, "ЛИЦЕНЗИЯ И АВТОРСКИЕ ПРАВА", func(): _show_legal_document("res://legal/BLACK_TIDE_LICENSE_RU.txt", "ЛИЦЕНЗИЯ BLACK TIDE"))
    _button(legal, "СТОРОННИЕ КОМПОНЕНТЫ И УВЕДОМЛЕНИЯ", func(): _show_legal_document("res://legal/THIRD_PARTY_NOTICES.txt", "СТОРОННИЕ КОМПОНЕНТЫ"))
    _label(page, "© 2026 grexov2017 · BLACK TIDE · Все права на оригинальные материалы защищены.")
    _label(page, "ПОДДЕРЖКА И ВОПРОСЫ ПО АВТОРСКИМ ПРАВАМ: grexov2017@gmail.com")
    _button(page, "НАПИСАТЬ В ПОДДЕРЖКУ", _open_support_email)
    _label(page, "ВОЗРАСТНОЙ ОРИЕНТИР: 16+ (предварительная самооценка, не присвоенный рейтинг)")
    _button(page, "УДАЛЕНИЕ АККАУНТА И ЛОКАЛЬНЫХ ДАННЫХ", _request_account_deletion)
    _button(page, "СВЕДЕНИЯ О ДАННЫХ И МИКРОФОНЕ", func(): _show_legal_document("res://legal/PRIVACY_POLICY_RU.txt", "ДАННЫЕ И МИКРОФОН"))

func _label(parent: Control, text_value: String) -> void:
    var label := Label.new()
    label.text = BlackTideLocalization.translate_text(text_value)
    label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
    parent.add_child(label)

func _button(parent: Control, text_value: String, action: Callable) -> Button:
    var button := Button.new()
    button.pressed.connect(_play_tactical_ui_audio)
    button.text = BlackTideLocalization.translate_text(text_value)
    button.custom_minimum_size = Vector2(0, 42)
    var style := StyleBoxFlat.new()
    style.bg_color = Color(0.08, 0.15, 0.21, 0.94)
    style.border_color = Color(0.2, 0.52, 0.66, 0.9)
    style.set_border_width_all(1)
    style.set_corner_radius_all(12)
    button.add_theme_stylebox_override("normal", style)
    button.add_theme_stylebox_override("hover", style)
    button.pressed.connect(action)
    parent.add_child(button)
    return button

func _toggle(parent: Control, caption: String, key: String, string_value: bool, labels: Array) -> void:
    _label(parent, caption)
    var current = config.get_value("control", key, false if not string_value else "hold")
    var button := Button.new()
    button.pressed.connect(_play_tactical_ui_audio)
    button.custom_minimum_size = Vector2(0, 42)
    var style := StyleBoxFlat.new()
    style.bg_color = Color(0.08, 0.15, 0.21, 0.94)
    style.border_color = Color(0.2, 0.52, 0.66, 0.9)
    style.set_border_width_all(1)
    style.set_corner_radius_all(12)
    button.add_theme_stylebox_override("normal", style)
    button.add_theme_stylebox_override("hover", style)
    var is_enabled := str(current) == "tap" if string_value else bool(current)
    button.text = labels[1] if is_enabled else labels[0]
    button.pressed.connect(func():
        if string_value:
            var next := "hold" if config.get_value("control", key, "hold") == "tap" else "tap"
            config.set_value("control", key, next)
            button.text = labels[1] if next == "tap" else labels[0]
        else:
            var next := not bool(config.get_value("control", key, false))
            config.set_value("control", key, next)
            button.text = labels[1] if next else labels[0]
        _save())
    parent.add_child(button)

func _slider(parent: Control, caption: String, key: String, low: int, high: int, fallback: int) -> void:
    _label(parent, caption)
    var row := HBoxContainer.new()
    parent.add_child(row)
    var slider := HSlider.new()
    slider.min_value = low
    slider.max_value = high
    slider.step = 1
    slider.value = int(config.get_value("media" if key in ["fov","music","sfx","voice"] else "control", key, fallback))
    slider.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    row.add_child(slider)
    var value := Label.new()
    value.custom_minimum_size.x = 48
    value.text = str(int(slider.value))
    row.add_child(value)
    slider.value_changed.connect(func(v):
        value.text = str(int(v))
        var section := "media" if key in ["fov","music","sfx","voice"] else "control"
        config.set_value(section, key, int(v))
        _save())

func _choice(parent: Control, caption: String, key: String, values: Array, labels: Array) -> void:
    _label(parent, caption)
    var row := HBoxContainer.new()
    parent.add_child(row)
    for i in range(values.size()):
        var value = values[i]
        _button(row, str(labels[i]), func(): _set_choice(key, value))

func _set_choice(key: String, value) -> void:
    var section := "language" if key in ["ui_language","voice_language"] else "media"
    var actual_key := "ui" if key == "ui_language" else ("voice" if key == "voice_language" else key)
    config.set_value(section, actual_key, int(value) if key == "fps" else value)
    if key == "ui_language": BlackTideLocalization.set_language(str(value))
    _save()
    if key == "voice_language":
        var radio := get_node_or_null("/root/BlackTide/RadioVoiceManager")
        if radio: radio.set_language(str(value))
    if key == "fov" and is_instance_valid(player): player.camera.fov = float(value)

func _apply_settings() -> void:
    var requested_fps := int(config.get_value("media", "fps", 60))
    var display_refresh := DisplayServer.screen_get_refresh_rate()
    # Respect the display's real refresh capability; never promise 120 FPS on a 60 Hz panel.
    if display_refresh > 0.0:
        requested_fps = mini(requested_fps, int(floor(display_refresh)))
    Engine.max_fps = maxi(30, requested_fps)
    var quality := str(config.get_value("media", "quality", "high"))
    var scale: float = float({"low":0.65,"medium":0.8,"high":1.0,"ultra":1.05}.get(quality,1.0))
    _apply_viewport_profile(get_tree().root, quality, scale)
    var world := (get_tree().current_scene.find_child("WorldEnvironment", true, false) as WorldEnvironment) if get_tree().current_scene else null
    if world and world.environment:
        # The Mobile renderer does not support SSAO; keep it disabled to avoid renderer warnings.
        world.environment.ssao_enabled = false
        world.environment.glow_enabled = quality == "ultra"
        world.environment.glow_intensity = 0.18 if quality == "ultra" else 0.0
        world.environment.fog_enabled = quality in ["high","ultra"]
        world.environment.tonemap_mode = Environment.TONE_MAPPER_FILMIC
    _apply_light_profile(get_tree().root,quality)
    var music_db := linear_to_db(maxf(0.001,float(config.get_value("media","music",80))/100.0))
    var sfx_db := linear_to_db(maxf(0.001,float(config.get_value("media","sfx",85))/100.0))
    var voice_db := linear_to_db(maxf(0.001,float(config.get_value("media","voice",90))/100.0))
    for pair in [["Music",music_db],["SFX",sfx_db],["Voice",voice_db]]:
        var idx := AudioServer.get_bus_index(pair[0])
        if idx >= 0: AudioServer.set_bus_volume_db(idx,float(pair[1]))
    if is_instance_valid(player):
        var configured_fov := float(config.get_value("media", "fov", 78))
        player.camera.fov = configured_fov
        if is_instance_valid(player.weapon):
            player.weapon.set("base_camera_fov", configured_fov)
            if player.ads and player.weapon.has_method("set_aiming"):
                player.weapon.call("set_aiming", true)
    var hud := get_tree().root.find_child("BattleHUD", true, false)
    if is_instance_valid(hud) and hud.has_method("apply_crosshair_settings"):
        hud.call("apply_crosshair_settings")

func _apply_light_profile(node: Node, quality: String) -> void:
    if node is DirectionalLight3D:
        var light := node as DirectionalLight3D
        light.shadow_enabled = quality in ["high","ultra"]
        light.directional_shadow_max_distance = 55.0 if quality == "high" else 80.0
    elif node is SpotLight3D:
        var spot := node as SpotLight3D
        spot.shadow_enabled = quality == "ultra"
    elif node is OmniLight3D:
        var omni := node as OmniLight3D
        omni.shadow_enabled = quality == "ultra"
    for child in node.get_children():
        _apply_light_profile(child,quality)

func _apply_viewport_profile(node: Node, quality: String, scale: float) -> void:
    if node is Viewport:
        var target := node as Viewport
        target.scaling_3d_scale = scale
        match quality:
            "low":
                target.msaa_3d = Viewport.MSAA_DISABLED
                target.screen_space_aa = Viewport.SCREEN_SPACE_AA_DISABLED
            "medium", "high":
                target.msaa_3d = Viewport.MSAA_2X
                target.screen_space_aa = Viewport.SCREEN_SPACE_AA_FXAA
            "ultra":
                target.msaa_3d = Viewport.MSAA_4X
                target.screen_space_aa = Viewport.SCREEN_SPACE_AA_FXAA
    for child in node.get_children():
        _apply_viewport_profile(child, quality, scale)

func _open_hud_editor() -> void:
    var hud := get_tree().root.find_child("BattleHUD", true, false) as BlackTideHUD
    if not is_instance_valid(hud):
        _notice("Боевой HUD появится после входа в матч.")
        return
    var window := Window.new()
    window.title = "РАСКЛАДКА HUD / BLACK TIDE"
    window.size = Vector2i(460, 190)
    window.min_size = Vector2i(400, 160)
    window.transient = true
    window.exclusive = true
    var content := VBoxContainer.new()
    content.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    content.add_theme_constant_override("separation", 12)
    content.add_theme_constant_override("margin_left", 16)
    content.add_theme_constant_override("margin_right", 16)
    content.add_theme_constant_override("margin_top", 16)
    content.add_theme_constant_override("margin_bottom", 16)
    window.add_child(content)
    var help := Label.new()
    help.text = "Перетаскивайте подсвеченные элементы HUD пальцем или мышью. Позиции сохраняются автоматически."
    help.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
    content.add_child(help)
    var done := Button.new()
    done.text = "ГОТОВО / СОХРАНИТЬ"
    done.custom_minimum_size.y = 46
    content.add_child(done)
    done.pressed.connect(func():
        hud.set_hud_layout_edit_mode(false)
        window.queue_free())
    window.close_requested.connect(func():
        hud.set_hud_layout_edit_mode(false)
        window.queue_free())
    add_child(window)
    window.popup_centered()
    hud.set_hud_layout_edit_mode(true)

func _open_crosshair_editor() -> void:
    var window := Window.new()
    window.title = "НАСТРОЙКА ПРИЦЕЛА"
    window.size = Vector2i(480, 360)
    window.min_size = Vector2i(420, 320)
    window.transient = true
    var content := VBoxContainer.new()
    content.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    content.add_theme_constant_override("separation", 10)
    content.add_theme_constant_override("margin_left", 16)
    content.add_theme_constant_override("margin_right", 16)
    content.add_theme_constant_override("margin_top", 16)
    content.add_theme_constant_override("margin_bottom", 16)
    window.add_child(content)
    var colors := OptionButton.new()
    colors.add_item("Голубой", 0)
    colors.add_item("Янтарный", 1)
    colors.add_item("Белый", 2)
    colors.add_item("Красный", 3)
    var saved_color := str(config.get_value("crosshair", "color", "#35d9ff"))
    var color_values := ["#35d9ff", "#f3a544", "#edf5f7", "#ff5364"]
    colors.select(maxi(0, color_values.find(saved_color)))
    content.add_child(_labeled_control("ЦВЕТ", colors))
    var size_slider := HSlider.new()
    size_slider.min_value = 4
    size_slider.max_value = 40
    size_slider.step = 1
    size_slider.value = float(config.get_value("crosshair", "size", 12))
    content.add_child(_labeled_control("РАЗМЕР", size_slider))
    var thickness_slider := HSlider.new()
    thickness_slider.min_value = 1
    thickness_slider.max_value = 8
    thickness_slider.step = 1
    thickness_slider.value = float(config.get_value("crosshair", "thickness", 2))
    content.add_child(_labeled_control("ТОЛЩИНА", thickness_slider))
    var dot := CheckBox.new()
    dot.text = "Центральная точка"
    dot.button_pressed = bool(config.get_value("crosshair", "dot", true))
    content.add_child(dot)
    var dynamic := CheckBox.new()
    dynamic.text = "Динамический прицел"
    dynamic.button_pressed = bool(config.get_value("crosshair", "dynamic", true))
    content.add_child(dynamic)
    var save := Button.new()
    save.text = "ПРИМЕНИТЬ"
    save.custom_minimum_size.y = 44
    content.add_child(save)
    save.pressed.connect(func():
        config.set_value("crosshair", "color", color_values[colors.selected])
        config.set_value("crosshair", "size", int(size_slider.value))
        config.set_value("crosshair", "thickness", int(thickness_slider.value))
        config.set_value("crosshair", "dot", dot.button_pressed)
        config.set_value("crosshair", "dynamic", dynamic.button_pressed)
        _save()
        var hud := get_tree().root.find_child("BattleHUD", true, false)
        if is_instance_valid(hud) and hud.has_method("apply_crosshair_settings"):
            hud.call("apply_crosshair_settings")
        window.queue_free())
    add_child(window)
    window.popup_centered()

func _labeled_control(caption: String, control: Control) -> HBoxContainer:
    var row := HBoxContainer.new()
    var label := Label.new()
    label.text = caption
    label.custom_minimum_size.x = 100
    row.add_child(label)
    control.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    row.add_child(control)
    return row

func _nickname_dialog() -> void:
    var dialog := AcceptDialog.new()
    dialog.title = "ИГРОВОЙ НИК"
    var edit := LineEdit.new()
    edit.placeholder_text = "Введите ник"
    dialog.add_child(edit)
    dialog.confirmed.connect(func():
        config.set_value("account","nickname",edit.text.strip_edges())
        _save())
    add_child(dialog)
    dialog.popup_centered()

func _copy_diagnostics() -> void:
    var fps := Engine.get_frames_per_second()
    var text_report := "BLACK TIDE diagnostics
OS: %s
Device: %s
FPS: %d
Renderer: %s
Player ID: %s" % [OS.get_name(),OS.get_model_name(),fps,RenderingServer.get_video_adapter_name(),_player_id()]
    DisplayServer.clipboard_set(text_report)
    _notice("Диагностика скопирована в буфер обмена.")

func _player_id() -> String:
    var id := str(config.get_value("account","player_id",""))
    if id.is_empty():
        id = "BT-" + str(abs(hash(OS.get_unique_id()))).pad_zeros(10)
        config.set_value("account","player_id",id)
        _save()
    return id

func _show_legal_document(document_path: String, title_text: String) -> void:
    var document := FileAccess.get_file_as_string(document_path)
    if document.is_empty():
        _notice("Юридический документ не найден: " + document_path)
        return
    var window := Window.new()
    window.title = title_text
    window.min_size = Vector2i(560, 440)
    window.size = Vector2i(760, 620)
    window.transient = true
    window.exclusive = true
    window.close_requested.connect(window.queue_free)
    var layout := VBoxContainer.new()
    layout.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    layout.add_theme_constant_override("separation", 10)
    layout.add_theme_constant_override("margin_left", 14)
    layout.add_theme_constant_override("margin_right", 14)
    layout.add_theme_constant_override("margin_top", 14)
    layout.add_theme_constant_override("margin_bottom", 14)
    window.add_child(layout)
    var scroll := ScrollContainer.new()
    scroll.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
    layout.add_child(scroll)
    var body := RichTextLabel.new()
    body.bbcode_enabled = false
    body.fit_content = false
    body.selection_enabled = true
    body.scroll_active = false
    body.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
    body.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    body.size_flags_vertical = Control.SIZE_EXPAND_FILL
    body.text = document
    scroll.add_child(body)
    var close := Button.new()
    close.text = "ЗАКРЫТЬ"
    close.custom_minimum_size = Vector2(0, 44)
    close.pressed.connect(window.queue_free)
    layout.add_child(close)
    add_child(window)
    window.popup_centered(Vector2i(760, 620))

func _open_support_email() -> void:
    var result := OS.shell_open("mailto:grexov2017@gmail.com?subject=BLACK%20TIDE%20-%20Поддержка")
    if result != OK:
        _notice("Напишите в поддержку: grexov2017@gmail.com")

func _notice(message_text: String) -> void:
    var dialog := AcceptDialog.new()
    dialog.dialog_text = message_text
    add_child(dialog)
    dialog.popup_centered()

func _defaults() -> void:
    config.clear()
    _load_settings()
    _notice("Основные настройки возвращены к значениям по умолчанию.")

func _request_account_deletion() -> void:
    var dialog := ConfirmationDialog.new()
    dialog.title = "УДАЛИТЬ ЛОКАЛЬНЫЕ ДАННЫЕ?"
    dialog.dialog_text = "Будут удалены локальный профиль, игровой прогресс, настройки, незавершённые покупки и сохранённая облачная сессия с этого устройства. Серверная учётная запись и облачные данные не удаляются этой операцией. Для полного удаления серверных данных обратитесь в поддержку: grexov2017@gmail.com."
    dialog.confirmed.connect(_delete_local_account_data)
    add_child(dialog)
    dialog.popup_centered()

func _delete_local_account_data() -> void:
    var local_files := [
        "user://settings.cfg",
        "user://black_tide_save.json",
        "user://black_tide_profile.cfg",
        "user://black_tide_progression.json",
        "user://black_tide_season01_events.cfg",
        "user://black_tide_battlepass.cfg",
        "user://wallet_pending.json",
        "user://bt_pending_purchases.json",
        "user://bt_pending_google_consumption.json",
        "user://supabase_session.cfg"
    ]
    for path in local_files:
        if FileAccess.file_exists(path):
            var error_code := DirAccess.remove_absolute(ProjectSettings.globalize_path(path))
            if error_code != OK:
                push_warning("BLACK TIDE could not remove local data file %s (error %d)." % [path,error_code])
    var game_state := get_node_or_null("/root/BlackTideGameState")
    if game_state != null and game_state.has_method("clear_cloud_session"):
        game_state.call("clear_cloud_session")
    config.clear()
    _load_settings()
    _notice("Локальные данные этого устройства удалены. Серверная учётная запись и облачные данные сохранены; для их удаления напишите grexov2017@gmail.com.")

func _play_tactical_ui_audio() -> void:
    var audio := get_node_or_null("/root/BlackTide/AudioManager")
    if is_instance_valid(audio):
        audio.call("play_ui_tone", 430.0, 0.065)
