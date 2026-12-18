extends TestCase


func test_levels() -> void:
	check_eq(Exposure.level(0.49), "hidden", "under half a shutter")
	check_eq(Exposure.level(0.5), "risky", "half a shutter")
	check_eq(Exposure.level(1.0), "exposed", "a full shutter")


## Walks real cameras past a tile and reports whether any of them takes the photo.
func _photographed(grid: Grid, enemy: Dictionary, t: Vector2i, slow: float, seed: int) -> bool:
	var h := Human.new()
	var target := {1: Vector2(t) + Vector2(0.5, 0.5)}
	var elapsed := 0.0
	var walked := 0.0
	while walked < grid.path.size() - 1:
		var i := int(walked)
		var a := Vector2(grid.path[i]) + Vector2(0.5, 0.5)
		var b := Vector2(grid.path[i + 1]) + Vector2(0.5, 0.5)
		h.pos = a.lerp(b, walked - i)
		if h.target_uid == -1:
			h.heading = Sight.sweep_heading((b - a).angle(), elapsed, seed)
		if h.watch(0.05, grid, enemy.sight, target):
			return true
		if not (bool(enemy.sight.stops) and h.target_uid != -1):
			walked += float(enemy.speed) * slow * 0.05
		elapsed += 0.05
	return false


func test_hidden_tiles_are_never_photographed_by_a_passing_camera() -> void:
	var d := GameData.load_all()
	var s := Sim.new(d)
	var empty: Array[Vector2i] = []
	var slow := float(d.cryptids.bigfoot.slowFactor)
	for wave in 3:
		s.wave_index = wave
		var cameras := s.next_wave_cameras()
		var hidden := 0
		for t: Vector2i in s.grid.valid_placements(d.cryptids.bigfoot, empty):
			if Exposure.level(Exposure.peak(s.grid, cameras, t, slow)) != "hidden":
				continue
			hidden += 1
			for enemy in cameras:
				for seed in [2, 3, 11]:
					check(not _photographed(s.grid, enemy, t, slow, seed), "wave %d tile %s by %s seed %d" % [wave + 1, str(t), enemy.id, seed])
		check(hidden > 0, "wave %d still has a hiding spot" % (wave + 1))


func test_marks_follow_the_next_wave() -> void:
	var d := GameData.load_all()
	var s := Sim.new(d)
	var none: Array[Dictionary] = []
	check_eq(Exposure.peak(s.grid, none, Vector2i(3, 2), 1.0), 0.0, "no cameras")
	check_eq(s.next_wave_cameras().size(), 1, "wave 1 is tourists only")
	var all: Array[Dictionary] = []
	for e: Dictionary in d.enemies.values():
		all.append(e)
	var sights: Array[Dictionary] = []
	for e in all:
		sights.append(e.sight)
	var levels := {}
	var empty: Array[Vector2i] = []
	for t: Vector2i in s.grid.valid_placements(d.cryptids.bigfoot, empty):
		var peak := Exposure.peak(s.grid, all, t, 1.0)
		levels[Exposure.level(peak)] = true
		if peak > 0.0:
			check(not Exposure.seen_from(s.grid, sights, t).is_empty(), "seen_from agrees at %s" % str(t))
	check(levels.size() >= 2, "tiles differ: %s" % str(levels.keys()))
