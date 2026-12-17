extends TestCase


func test_tile_at_ignores_the_letterbox() -> void:
	var board := BoardView.new()
	board.cols = 7
	board.rows = 10
	# 100 px tiles, with a 10 px margin left and right.
	board.size = Vector2(720, 1000)
	check_eq(board.tile_at(Vector2(11, 1)), Vector2i(0, 0), "top left")
	check_eq(board.tile_at(Vector2(709, 999)), Vector2i(6, 9), "bottom right")
	for p: Vector2 in [Vector2(9, 500), Vector2(711, 500), Vector2(300, -1), Vector2(300, 1001)]:
		check_eq(board.tile_at(p), Vector2i(-1, -1), "outside %s" % p)
	board.free()


func test_marks_change_as_soon_as_the_card_does() -> void:
	var main: Control = load("res://game/view/main.gd").new()
	main.sim = Sim.new(GameData.load_all())
	main.board = BoardView.new()
	main.board.setup(main.sim)
	main._on_card("mothman")
	# Two tiles off the trail: Mothman may stand there, Bigfoot (the default) may not.
	check(main.board.marks.has(Vector2i(0, 3)), "mothman marks")
	main.board.free()
	main.free()


func test_unit_row_keeps_its_space_so_the_board_never_jumps() -> void:
	var sim := Sim.new(GameData.load_all())
	var board := BoardView.new()
	board.setup(sim)
	var hud := Hud.new()
	hud.build(sim, board)
	var state := {"hint": "", "placing": "", "selected": -1, "moving": false, "speed": 1, "muted": false}
	hud.refresh(sim, state)
	check(hud._inspector.visible, "row stays in the layout")
	check_eq(hud._inspector.modulate.a, 0.0, "but is not seen")
	check(hud._sell.disabled, "or pressed")
	state.selected = sim.place("bigfoot", Vector2i(3, 2)).uid
	hud.refresh(sim, state)
	check_eq(hud._inspector.modulate.a, 1.0, "shown with a selection")
	check(not hud._sell.disabled, "usable")
	hud.free()
