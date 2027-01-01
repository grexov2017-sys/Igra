extends Node
class_name BlackTideRadio
signal callout(text: String)
var language="ru"
var lines={"match_start":["Вперёд, зачищаем сектор!","Move in. Clear the sector!"],"reload":["Меняю магазин, прикрой!","Reloading, cover me!"],"grenade":["Граната пошла!","Frag out!"],"flash":["Светошумовая!","Flash out!"],"enemy_down":["Противник ликвидирован.","Enemy down."],"bomb_a":["Бомба установлена на точке А.","Bomb planted at site A."],"bomb_b":["Бомба установлена на точке Б.","Bomb planted at site B."],"defuse":["Начинаю обезвреживание.","Starting defuse."],"defused":["Бомба обезврежена.","Bomb defused."],"victory":["Раунд за нами!","Round is ours!"]}
func set_language(code: String) -> void:
    language="en" if code.to_lower()=="en" else "ru"
func announce(event_id: String) -> void:
    if not lines.has(event_id): return
    callout.emit(lines[event_id][1 if language=="en" else 0])
    _animate_operator_speech(lines[event_id][1 if language=="en" else 0])
    var audio=get_node_or_null("/root/BlackTide/AudioManager")
    if audio:
        var voice_path="res://assets/audio/radio/%s/%s.wav" % [language,event_id]
        if FileAccess.file_exists(voice_path):
            audio.play_voice(voice_path)
        else:
            audio.play_ui_tone(880,0.05)

func _animate_operator_speech(spoken_text: String) -> void:
    var operators := get_tree().get_nodes_in_group("player_operator")
    if operators.is_empty():
        return
    var facial := operators[0].find_child("FacialExpressionController", true, false)
    if facial == null or not facial.has_method("speak_visemes"):
        return
    var vowel_shapes := {
        "а": "Viseme_A", "я": "Viseme_A", "a": "Viseme_A",
        "о": "Viseme_O", "ё": "Viseme_O", "у": "Viseme_O", "ю": "Viseme_O", "o": "Viseme_O", "u": "Viseme_O",
        "э": "Viseme_E", "е": "Viseme_E", "и": "Viseme_E", "ы": "Viseme_E", "e": "Viseme_E", "i": "Viseme_E"
    }
    var sequence: Array[String] = []
    for character in spoken_text.to_lower():
        if vowel_shapes.has(character):
            sequence.append(str(vowel_shapes[character]))
    if sequence.is_empty():
        sequence = ["Viseme_A", "Viseme_O", "Viseme_E"]
    facial.call("speak_visemes", sequence, 0.105)
