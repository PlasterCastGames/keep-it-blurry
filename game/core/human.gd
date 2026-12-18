class_name Human
extends RefCounted
## One human on the trail, and the state of their camera.

const SNAP_RECHARGE := 2.5

var uid: int = 0
var type_id: String = ""
var hp: float = 0.0
var max_hp: float = 0.0
var pos: Vector2 = Vector2.ZERO
var path_index: int = 0
var path_progress: float = 0.0
var heading: float = 0.0
var shutter: float = 0.0
var target_uid: int = -1
var recharge: float = 0.0
var slow_factor: float = 1.0
var slow_timer: float = 0.0


## Advances the camera. Returns true on the step it takes a photo.
func watch(dt: float, grid: Grid, sight: Dictionary, targets: Dictionary) -> bool:
	if recharge > 0.0:
		recharge = maxf(0.0, recharge - dt)
		return false
	if not (targets.has(target_uid) and Sight.can_see(grid, pos, heading, sight, targets[target_uid])):
		target_uid = -1
		for uid_seen: int in targets:
			if Sight.can_see(grid, pos, heading, sight, targets[uid_seen]):
				target_uid = uid_seen
				break
	if target_uid == -1:
		shutter = maxf(0.0, shutter - dt)
		return false
	shutter += dt
	# Tolerance so that twenty 0.1 s steps make 2.0 s.
	if shutter < float(sight.shutter) - 0.0001:
		return false
	clear_shot()
	recharge = SNAP_RECHARGE
	return true


func clear_shot() -> void:
	shutter = 0.0
	target_uid = -1
