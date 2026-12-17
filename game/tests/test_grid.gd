extends TestCase


func _data() -> Dictionary:
	return GameData.load_all()


func _can(id: String, t: Vector2i, occupied: Array[Vector2i] = []) -> bool:
	var d := _data()
	return Grid.build(d.map).can_place(d.cryptids[id], occupied, t)


func test_placement() -> void:
	check(_can("bigfoot", Vector2i(3, 2)), "bigfoot one off")
	check(not _can("bigfoot", Vector2i(2, 1)), "bigfoot on trail")
	check(not _can("bigfoot", Vector2i(0, 9)), "bigfoot too far")
	check(not _can("bigfoot", Vector2i(2, 2)), "bigfoot on boulder")
	check(_can("mothman", Vector2i(3, 2)), "mothman")
	check(not _can("mothman", Vector2i(2, 1)), "mothman on trail")
	check(not _can("mothman", Vector2i(3, 3)), "mothman on pine")
	var taken: Array[Vector2i] = [Vector2i(4, 2)]
	check(not _can("chupacabra", Vector2i(4, 2), taken), "occupied")
	check(not _can("bigfoot", Vector2i(-1, 0)), "off board")


func test_path_goes_around_obstacles() -> void:
	var grid := Grid.build(_data().map)
	var path := grid.find_path(Vector2i(1, 2), Vector2i(3, 2))
	check(path.size() > 2, "detour")
	check(not path.has(Vector2i(2, 2)), "not through boulder")
	check_eq(path.back(), Vector2i(3, 2), "ends at goal")


func test_roam_shrinks_with_depth() -> void:
	var d := _data()
	var grid := Grid.build(d.map)
	var best := {1: 0, 2: 0, 3: 0}
	var never_further := true
	var empty: Array[Vector2i] = []
	for t: Vector2i in grid.valid_placements(d.cryptids.chupacabra, empty):
		var depth := grid.dist_from_path(t)
		var trail := 0
		for r: Vector2i in grid.roam_tiles(t):
			never_further = never_further and grid.dist_from_path(r) <= depth
			trail += int(grid.dist_from_path(r) == 0)
		best[depth] = maxi(best[depth], trail)
	check(never_further, "never roams further back than camp")
	check(best[1] > best[3], "deep camp covers less trail: %s" % best)
