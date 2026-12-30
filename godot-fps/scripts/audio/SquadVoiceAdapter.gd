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
func _set_transmitting(value: bool) -> void:
    transmitting = value
    if microphone_player:
        if transmitting and not microphone_player.playing: microphone_player.play()
        elif not transmitting and microphone_player.playing: microphone_player.stop()
    microphone_state_changed.emit(transmitting,"OPEN MIC" if mode == Mode.OPEN_MIC else "PUSH-TO-TALK")
    if native_adapter and native_adapter.has_method("set_transmitting"):
        native_adapter.call("set_transmitting",transmitting)
func set_remote_speaker(uid: String, active: bool) -> void:
    speaker_state_changed.emit(uid,active)
