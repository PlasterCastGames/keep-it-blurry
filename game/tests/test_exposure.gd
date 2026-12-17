extends TestCase


func test_levels() -> void:
	check_eq(Exposure.level(0.079), "hidden", "0.079")
	check_eq(Exposure.level(0.08), "risky", "0.08")
	check_eq(Exposure.level(0.15), "exposed", "0.15")


func test_shares_follow_the_next_wave() -> void:
	var d := GameData.load_all()
	var s := Sim.new(d)
	var none: Array[Dictionary] = []
	check_eq(Exposure.share(s.grid, none, Vector2i(3, 2)), 0.0, "no cameras")
	check_eq(s.next_wave_sights().size(), 1, "wave 1 is tourists only")
	var all: Array[Dictionary] = []
	for e: Dictionary in d.enemies.values():
		all.append(e.sight)
	var levels := {}
	var empty: Array[Vector2i] = []
	for t: Vector2i in s.grid.valid_placements(d.cryptids.bigfoot, empty):
		var share := Exposure.share(s.grid, all, t)
		levels[Exposure.level(share)] = true
		check_eq(Exposure.seen_from(s.grid, all, t).is_empty(), share == 0.0, "seen_from agrees at %s" % t)
	check(levels.size() >= 2, "tiles differ: %s" % str(levels.keys()))
