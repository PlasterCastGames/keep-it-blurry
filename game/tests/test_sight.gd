extends TestCase

const DT := 0.1


func _grid(obstacles: Array = []) -> Grid:
	return Grid.build({"cols": 7, "rows": 10, "path": [{"col": 0, "row": 0}, {"col": 1, "row": 0}], "obstacles": obstacles})


func _tourist() -> Dictionary:
	return GameData.load_all().enemies.tourist.sight


func _watcher() -> Human:
	var h := Human.new()
	h.pos = Vector2(1.5, 5.5)
	h.heading = 0.0
	return h


func test_can_see() -> void:
	var s := _tourist()
	var open := _grid()
	var from := Vector2(1.5, 5.5)
	check(Sight.can_see(open, from, 0.0, s, Vector2(3.0, 5.5)), "ahead")
	check(not Sight.can_see(open, from, 0.0, s, Vector2(4.5, 5.5)), "out of range")
	check(not Sight.can_see(open, from, 0.0, s, Vector2(1.5, 7.0)), "outside cone")
	var walled := _grid([{"col": 2, "row": 5, "kind": "boulder"}])
	check(not Sight.can_see(walled, from, 0.0, s, Vector2(3.3, 5.5)), "behind boulder")


func test_sweep_heading() -> void:
	check_eq(Sight.sweep_heading(0.0, 0.0, 0), 0.0, "no offset at zero")
	check(is_equal_approx(Sight.sweep_heading(1.0, 1.0, 2), 1.0 + sin(3.6) * 0.75), "formula")


func test_full_shutter_snaps_then_recharges() -> void:
	var h := _watcher()
	var grid := _grid()
	var targets := {7: Vector2(3.0, 5.5)}
	var early := false
	for i in 19:
		early = h.watch(DT, grid, _tourist(), targets) or early
	check(not early, "no snap at 1.9 s")
	check(h.watch(DT, grid, _tourist(), targets), "snap at 2.0 s")
	check_eq(h.recharge, 2.5, "recharge")
	check_eq(h.shutter, 0.0, "shutter reset")


func test_shutter_drains_when_target_leaves() -> void:
	var h := _watcher()
	var grid := _grid()
	for i in 10:
		h.watch(DT, grid, _tourist(), {7: Vector2(3.0, 5.5)})
	var snapped := false
	for i in 5:
		snapped = h.watch(DT, grid, _tourist(), {}) or snapped
	check(not snapped, "no snap")
	check(is_equal_approx(h.shutter, 0.5), "drained to 0.5, got %s" % h.shutter)
	check_eq(h.target_uid, -1, "target dropped")
