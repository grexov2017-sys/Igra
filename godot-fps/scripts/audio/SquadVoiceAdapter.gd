extends Node
class_name BlackTideSquadVoice
signal microphone_state_changed(active: bool, mode: String)
signal speaker_state_changed(player_id: String, speaking: bool)
enum Mode { PUSH_TO_TALK, OPEN_MIC }
var mode := Mode.PUSH_TO_TALK
var muted := false
var transmitting := false
var native_adapter: Object
var microphone_player: AudioStreamPlayer
var voice_animation_clock := 0.0
var voice_viseme_index := 0
const VOICE_VISEMES := ["Viseme_A", "Viseme_E", "Viseme_O", "Viseme_A", "Viseme_O"]
func _ready() -> void:
    if OS.has_feature("android"):
        OS.request_permissions()
    microphone_player = AudioStreamPlayer.new()
    microphone_player.name = "SquadMicrophoneCapture"
    microphone_player.stream = AudioStreamMicrophone.new()
    add_child(microphone_player)
func configure(adapter: Object = null) -> void:
    native_adapter = adapter
func set_mode(value: int) -> void:
    mode = value
    if mode == Mode.OPEN_MIC: _set_transmitting(not muted)
    else: _set_transmitting(false)
func press_to_talk(down: bool) -> void:
    if mode == Mode.PUSH_TO_TALK: _set_transmitting(down and not muted)
func set_muted(value: bool) -> void:
    muted = value
    _set_transmitting(mode == Mode.OPEN_MIC and not muted)
func _process(delta: float) -> void:
    if not transmitting:
        return
    voice_animation_clock += delta
    if voice_animation_clock >= 0.14:
        voice_animation_clock = 0.0
        var facial := _local_facial_controller()
        if facial != null and facial.has_method("set_viseme"):
            facial.call("set_viseme", VOICE_VISEMES[voice_viseme_index], 0.58)
        voice_viseme_index = posmod(voice_viseme_index + 1, VOICE_VISEMES.size())

func _local_facial_controller() -> Node:
    var operators := get_tree().get_nodes_in_group("player_operator")
    if operators.is_empty():
        return null
    return operators[0].find_child("FacialExpressionController", true, false)

func _set_transmitting(value: bool) -> void:
    transmitting = value
    if not transmitting:
        voice_animation_clock = 0.0
        var facial := _local_facial_controller()
        if facial != null and facial.has_method("set_viseme"):
            facial.call("set_viseme", "", 0.0)
    if microphone_player:
        if transmitting and not microphone_player.playing: microphone_player.play()
        elif not transmitting and microphone_player.playing: microphone_player.stop()
    microphone_state_changed.emit(transmitting,"OPEN MIC" if mode == Mode.OPEN_MIC else "PUSH-TO-TALK")
    if native_adapter and native_adapter.has_method("set_transmitting"):
        native_adapter.call("set_transmitting",transmitting)
func set_remote_speaker(uid: String, active: bool) -> void:
    speaker_state_changed.emit(uid,active)
