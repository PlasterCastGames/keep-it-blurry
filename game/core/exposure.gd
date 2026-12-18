class_name Exposure
extends RefCounted
## How close cameras come to photographing a cryptid on a tile, for the placement preview.

const RISKY_FROM := 0.5
const EXPOSED_FROM := 1.0
const SAMPLES_PER_STEP := 4
const WALK_STEP := 0.1
## Sweep timings tried; a human's sweep depends on when they arrive.
const SWEEPS := 8


## The fullest any of these cameras' shutters gets on one walk past t; 1.0 is a photo.
## `slow` is the speed factor the cryptid puts on passing humans.
static func peak(grid: Grid, cameras: Array[Dictionary], t: Vector2i, slow: float) -> float:
	var best := 0.0
	for camera in cameras:
		if bool(camera.sight.stops):
			# They stand still while filling, so any sight of the tile ends in a photo.
			var sights: Array[Dictionary] = [camera.sight]
			if not _seeing_samples(grid, sights, t).is_empty():
				return EXPOSED_FROM
		else:
			best = maxf(best, _walk_past(grid, camera, t, slow))
			if best >= EXPOSED_FROM:
				break
	return best


static func level(value: float) -> String:
	if value < RISKY_FROM:
		return "hidden"
	return "risky" if value < EXPOSED_FROM else "exposed"


## Follows Human.watch along the whole trail for a camera that keeps walking.
static func _walk_past(grid: Grid, camera: Dictionary, t: Vector2i, slow: float) -> float:
	var sight: Dictionary = camera.sight
	var target := Vector2(t) + Vector2(0.5, 0.5)
	var half := Vector2(0.5, 0.5)
	var full := float(sight.shutter)
	var half_angle := deg_to_rad(float(sight.halfAngle))
	var stride := float(camera.speed) * slow * WALK_STEP

	# Range and obstacles depend only on where the human is, so work them out once.
	var travels := PackedFloat32Array()
	var angles := PackedFloat32Array()
	var reachable := PackedByteArray()
	var walked := 0.0
	while walked < grid.path.size() - 1:
		var i := int(walked)
		var a := Vector2(grid.path[i]) + half
		var b := Vector2(grid.path[i + 1]) + half
		var offset := target - a.lerp(b, walked - i)
		var dist := offset.length()
		var clear := dist <= float(sight.range) and Sight.ray_length(grid, target - offset, offset.angle(), dist) >= dist
		travels.append((b - a).angle())
		angles.append(offset.angle())
		reachable.append(1 if clear else 0)
		walked += stride

	var best := 0.0
	for seed in SWEEPS:
		var shutter := 0.0
		var heading := 0.0
		var filling := false
		for n in travels.size():
			if not filling:
				heading = Sight.sweep_heading(travels[n], n * WALK_STEP, seed)
			filling = reachable[n] == 1 and absf(angle_difference(heading, angles[n])) <= half_angle
			shutter = shutter + WALK_STEP if filling else maxf(0.0, shutter - WALK_STEP)
			best = maxf(best, shutter / full)
			if best >= EXPOSED_FROM - 0.001:
				return EXPOSED_FROM
	return best


## Indices of the trail tiles from which some camera could see t.
static func seen_from(grid: Grid, sights: Array[Dictionary], t: Vector2i) -> Array[int]:
	var result: Array[int] = []
	for sample: int in _seeing_samples(grid, sights, t):
		@warning_ignore("integer_division")
		var index := sample / SAMPLES_PER_STEP
		if not result.has(index):
			result.append(index)
	return result


static func _seeing_samples(grid: Grid, sights: Array[Dictionary], t: Vector2i) -> Array[int]:
	# The sweep is covered by widening each cone by the sweep arc.
	var swept: Array[Dictionary] = []
	for sight in sights:
		var wide := sight.duplicate()
		wide.halfAngle = float(sight.halfAngle) + rad_to_deg(Sight.SWEEP_ARC)
		swept.append(wide)
	var target := Vector2(t) + Vector2(0.5, 0.5)
	var half := Vector2(0.5, 0.5)
	var result: Array[int] = []
	for i in grid.path.size() - 1:
		var a := Vector2(grid.path[i]) + half
		var b := Vector2(grid.path[i + 1]) + half
		var travel := (b - a).angle()
		for k in SAMPLES_PER_STEP:
			var from := a.lerp(b, float(k) / SAMPLES_PER_STEP)
			for sight in swept:
				if Sight.can_see(grid, from, travel, sight, target):
					result.append(i * SAMPLES_PER_STEP + k)
					break
	return result
