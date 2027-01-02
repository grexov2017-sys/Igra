extends SceneTree

func _initialize() -> void:
    call_deferred("_run")

func _run() -> void:
    var required_documents := [
        "res://legal/PRIVACY_POLICY_RU.txt",
        "res://legal/BLACK_TIDE_LICENSE_RU.txt",
        "res://legal/THIRD_PARTY_NOTICES.txt"
    ]
    for document_path in required_documents:
        if not FileAccess.file_exists(document_path):
            push_error("BLACK TIDE legal document is missing: " + document_path)
            quit(1)
            return
        var document := FileAccess.get_file_as_string(document_path)
        if document.strip_edges().is_empty():
            push_error("BLACK TIDE legal document is empty: " + document_path)
            quit(1)
            return
        if not document.contains("grexov2017@gmail.com"):
            push_error("BLACK TIDE legal document has no support contact: " + document_path)
            quit(1)
            return

    var settings_source := FileAccess.get_file_as_string("res://scripts/ui/SettingsMenu.gd")
    var required_settings_text := [
        "ПОЛИТИКА КОНФИДЕНЦИАЛЬНОСТИ",
        "ЛИЦЕНЗИЯ И АВТОРСКИЕ ПРАВА",
        "НАПИСАТЬ В ПОДДЕРЖКУ",
        "grexov2017@gmail.com",
        "res://legal/PRIVACY_POLICY_RU.txt",
        "res://legal/BLACK_TIDE_LICENSE_RU.txt",
        "func _delete_local_account_data()",
        "user://black_tide_save.json",
        "user://black_tide_profile.cfg",
        "user://black_tide_progression.json",
        "user://black_tide_season01_events.cfg",
        "user://black_tide_battlepass.cfg",
        "user://supabase_session.cfg",
        "clear_cloud_session",
        "Серверная учётная запись и облачные данные сохранены",
        '["30", "60", "120"]',
        "DisplayServer.screen_get_refresh_rate",
        "never promise 120 FPS on a 60 Hz panel"
    ]
    for expected in required_settings_text:
        if not settings_source.contains(expected):
            push_error("BLACK TIDE settings are missing legal/support entry: " + expected)
            quit(1)
            return
    if settings_source.contains("Этот экран является заглушкой"):
        push_error("Placeholder legal text remains in BLACK TIDE settings")
        quit(1)
        return

    print("BLACK TIDE LEGAL DOCUMENTS AND SETTINGS TESTS PASSED")
    quit(0)
