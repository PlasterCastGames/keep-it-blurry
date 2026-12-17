class_name Sfx
extends Node
## Placeholder sounds: short tones generated in code.

const RATE := 22050
# kind -> [start Hz, end Hz, seconds, noise 0..1]
const TONES := {
	"boulder": [130.0, 50.0, 0.18, 0.4],
	"beam": [900.0, 300.0, 0.10, 0.0],
	"claw": [500.0, 200.0, 0.06, 0.6],
	"defeated": [420.0, 840.0, 0.14, 0.0],
	"snap": [1800.0, 600.0, 0.12, 0.7],
	"blinded": [1200.0, 1600.0, 0.16, 0.0],
	"fog": [220.0, 160.0, 0.6, 0.9],
}

var muted: bool = false
var _streams: Dictionary = {}
var _players: Array[AudioStreamPlayer] = []
var _next: int = 0


func _ready() -> void:
	for i in 6:
		var player := AudioStreamPlayer.new()
		player.volume_db = -10.0
		add_child(player)
		_players.append(player)


func play(kind: String) -> void:
	if muted or _players.is_empty() or not TONES.has(kind):
		return
	var player := _players[_next]
	_next = (_next + 1) % _players.size()
	player.stream = stream_for(kind)
	player.play()


func stream_for(kind: String) -> AudioStreamWAV:
	if _streams.has(kind):
		return _streams[kind]
	var tone: Array = TONES[kind]
	var count := int(RATE * float(tone[2]))
	var bytes := PackedByteArray()
	bytes.resize(count * 2)
	var rng := RandomNumberGenerator.new()
	rng.seed = hash(kind)
	var phase := 0.0
	for i in count:
		var t := float(i) / count
		phase += TAU * lerpf(tone[0], tone[1], t) / RATE
		var value := lerpf(sin(phase), rng.randf_range(-1.0, 1.0), tone[3]) * (1.0 - t)
		bytes.encode_s16(i * 2, int(value * 20000.0))
	var stream := AudioStreamWAV.new()
	stream.format = AudioStreamWAV.FORMAT_16_BITS
	stream.mix_rate = RATE
	stream.data = bytes
	_streams[kind] = stream
	return stream
