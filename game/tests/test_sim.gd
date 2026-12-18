extends TestCase


func _sim() -> Sim:
	return Sim.new(GameData.load_all())


func _add_human(s: Sim, type_id: String, at: Vector2, path_index: int) -> Human:
	var h := Human.new()
	h.uid = 900 + s.humans.size()
	h.type_id = type_id
	h.hp = 999.0
	h.max_hp = 999.0
	h.pos = at
	h.path_index = path_index
	s.humans.append(h)
	return h


func test_refunds() -> void:
	var s := _sim()
	var start := s.pinecones
	var unit := s.place("bigfoot", Vector2i(1, 2))
	check(unit != null, "placed")
	check_eq(s.pinecones, start - 50, "paid")
	check_eq(s.sell(unit.uid), 50, "full refund in prep")
	check_eq(s.pinecones, start, "restored")
	unit = s.place("bigfoot", Vector2i(1, 2))
	s.start_wave()
	check_eq(s.sell(unit.uid), 38, "75% mid-wave")


func test_reposition() -> void:
	var s := _sim()
	var unit := s.place("chupacabra", Vector2i(4, 2))
	check(not s.reposition(unit.uid, Vector2i(2, 2)), "boulder")
	check(not s.reposition(unit.uid, Vector2i(3, 3)), "pine")
	check(s.reposition(unit.uid, Vector2i(3, 2)), "open grass")
	check_eq(unit.anchor, Vector2i(3, 2), "anchor")


func test_clarity_tiers() -> void:
	check_eq(Clarity.tier(0, 0), "potato", "0")
	check_eq(Clarity.tier(10, 10), "potato", "10")
	check_eq(Clarity.tier(25, 25), "blurry", "25")
	check_eq(Clarity.tier(55, 55), "tooClose", "55")
	check_eq(Clarity.tier(20, 100), "exposed", "total 100")
	var summary := Clarity.summary(1, "Sunday Strollers", 5.0, 5.0, GameData.load_all().headlines, "bigfoot")
	check_eq(summary.stars, 3, "stars")
	check_eq(summary.bonusPinecones, 30, "bonus")


func test_fog() -> void:
	var s := _sim()
	s.place("bigfoot", Vector2i(1, 2))
	s.start_wave()
	s.clarity = 20.0
	s.wave_clarity = 20.0
	var h := _add_human(s, "birdwatcher", Vector2(4.5, 1.5), 4)
	h.shutter = 2.0
	h.target_uid = s.units[0].uid
	check(s.fog(), "activated")
	check_eq(s.clarity, 14.0, "clarity")
	check_eq(h.shutter, 0.0, "shutter emptied")
	check_eq(h.target_uid, -1, "target dropped")
	# A camera with a clear view stays blank while the fog lasts.
	var t := _add_human(s, "tourist", s.units[0].pos - Vector2(0.0, 0.8), 6)
	for i in 30:
		s.step(0.05)
	check_eq(t.shutter, 0.0, "no filling in fog")


func test_wave_finishes_and_buttons_cannot_double_fire() -> void:
	var s := _sim()
	s.place("bigfoot", Vector2i(4, 2))
	s.place("mothman", Vector2i(3, 2))
	check(s.start_wave(), "first start")
	check(not s.start_wave(), "second start refused")
	for i in 2000:
		if s.phase != "wave":
			break
		s.step(0.05)
	check_eq(s.phase, "wave_summary", "wave over")
	check(not s.last_polaroid.is_empty(), "polaroid")
	s.acknowledge_polaroid()
	s.acknowledge_polaroid()
	check_eq(s.phase, "prep", "prep")
	check_eq(s.wave_index, 1, "advanced once")


func test_huge_dt_is_capped() -> void:
	var a := _sim()
	var b := _sim()
	for s: Sim in [a, b]:
		s.start_wave()
		for i in 12:
			s.step(0.05)
	a.step(30.0)
	b.step(0.05)
	check_eq(a.humans.size(), b.humans.size(), "same humans")
	check(a.humans[0].pos.is_equal_approx(b.humans[0].pos), "no teleport")


func test_only_mothman_blinds() -> void:
	for id: String in ["mothman", "bigfoot"]:
		var s := _sim()
		var unit := s.place(id, Vector2i(3, 2))
		s.start_wave()
		s.pending.clear()
		var h := _add_human(s, "tourist", Vector2(3.5, 1.5), 3)
		h.shutter = 0.5
		h.target_uid = unit.uid
		h.heading = PI / 2.0
		s.step(0.05)
		if id == "mothman":
			check_eq(h.recharge, Sim.BLIND_TIME, "mothman blinds")
		else:
			check_eq(h.recharge, 0.0, "bigfoot does not")


func test_exposed_is_game_over() -> void:
	var s := _sim()
	var unit := s.place("bigfoot", Vector2i(3, 2))
	s.start_wave()
	s.clarity = 99.0
	var h := _add_human(s, "tourist", Vector2(3.5, 1.5), 3)
	h.heading = PI / 2.0
	h.target_uid = unit.uid
	h.shutter = 1.99
	s.step(0.05)
	check_eq(s.phase, "game_over", "game over")
	check_eq(s.last_polaroid.tier, "exposed", "tier")
	check(s.place("mothman", Vector2i(3, 3)) == null, "no placing after")
