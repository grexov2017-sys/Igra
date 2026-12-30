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
    var audio=get_node_or_null("/root/BlackTide/AudioManager")
    if audio:
        var voice_path="res://assets/audio/radio/%s/%s.wav" % [language,event_id]
        if FileAccess.file_exists(voice_path):
            audio.play_voice(voice_path)
        else:
            audio.play_ui_tone(880,0.05)
