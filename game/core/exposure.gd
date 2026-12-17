class_name Exposure
extends RefCounted
## How often cameras could see a tile, for the placement preview.

const HIDDEN_BELOW := 0.08
const RISKY_BELOW := 0.15
const SAMPLES_PER_STEP := 4


static func share(grid: Grid, sights: Array[Dictionary], t: Vector2i) -> float:
	var total := (grid.path.size() - 1) * SAMPLES_PER_STEP
	return float(_seeing_samples(grid, sights, t).size()) / total


static func level(value: float) -> String:
	if value < HIDDEN_BELOW:
		return "hidden"
	return "risky" if value < RISKY_BELOW else "exposed"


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
