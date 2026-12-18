class_name Sight
extends RefCounted
## What a camera can see. Obstacles block the view.

const RAY_STEP := 0.1
const SWEEP_SPEED := 1.6
const SWEEP_ARC := 0.75


static func ray_length(grid: Grid, from: Vector2, angle: float, max_dist: float) -> float:
	var dir := Vector2.from_angle(angle)
	var d := RAY_STEP
	while d <= max_dist:
		if grid.kind(Vector2i((from + dir * d).floor())) == "obstacle":
			return d
		d += RAY_STEP
	return max_dist


static func can_see(grid: Grid, from: Vector2, heading: float, sight: Dictionary, target: Vector2) -> bool:
	# "cone" is the only shape so far; lanterns and others get their own branch here.
	assert(sight.shape == "cone", "Unknown sight shape: %s" % sight.shape)
	var offset := target - from
	var dist := offset.length()
	if dist > float(sight.range):
		return false
	if dist > 0.3 and absf(angle_difference(heading, offset.angle())) > deg_to_rad(float(sight.halfAngle)):
		return false
	return ray_length(grid, from, offset.angle(), dist) >= dist


static func sweep_heading(travel_angle: float, elapsed: float, seed: int) -> float:
	return travel_angle + sin(elapsed * SWEEP_SPEED + seed) * SWEEP_ARC
