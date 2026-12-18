class_name BoardView
extends Control
## Draws the map with placeholder shapes and reports taps as tiles.

signal tile_tapped(tile: Vector2i)

const NO_TILE := Vector2i(-1, -1)
const CRYPTID_LETTERS := {"bigfoot": "B", "mothman": "M", "chupacabra": "C"}

var cols: int = 7
var rows: int = 10
var sim: Sim
## Tile -> "hidden" | "risky" | "exposed", while placing or moving.
var marks: Dictionary = {}
var seen_trail: Array[int] = []
var preview_tile: Vector2i = NO_TILE
var selected_uid: int = -1
var attacks: Array[Dictionary] = []
var popups: Array[Dictionary] = []


func setup(game: Sim) -> void:
	sim = game
	cols = game.grid.cols
	rows = game.grid.rows


func tile_size() -> float:
	return minf(size.x / cols, size.y / rows)


func board_origin() -> Vector2:
	return (size - Vector2(cols, rows) * tile_size()) / 2.0


func tile_at(local: Vector2) -> Vector2i:
	var t := Vector2i(((local - board_origin()) / tile_size()).floor())
	if t.x < 0 or t.y < 0 or t.x >= cols or t.y >= rows:
		return NO_TILE
	return t


func _gui_input(event: InputEvent) -> void:
	# Touch arrives here too, as an emulated left click.
	if event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
		var t := tile_at(event.position)
		if t != NO_TILE:
			tile_tapped.emit(t)


func animate(delta: float) -> void:
	for list: Array in [attacks, popups]:
		for i in range(list.size() - 1, -1, -1):
			list[i].time -= delta
			if list[i].time <= 0.0:
				list.remove_at(i)
	queue_redraw()


func add_event(event: Dictionary) -> void:
	if event.has("from"):
		attacks.append({"from": event.from, "pos": event.pos, "time": 0.15})
	elif event.text != "":
		popups.append({"pos": event.pos, "text": event.text, "time": 0.9})


func _draw() -> void:
	if sim == null:
		return
	# Everything below is drawn in tile units scaled up to pixels.
	var s := tile_size()
	draw_set_transform(board_origin())
	_draw_ground(s)
	_draw_marks(s)
	_draw_beams(s)
	_draw_units(s)
	_draw_humans(s)
	_draw_effects(s)


func _rect(t: Vector2i, s: float) -> Rect2:
	return Rect2(Vector2(t) * s, Vector2(s, s))


func _draw_ground(s: float) -> void:
	for row in rows:
		for col in cols:
			var t := Vector2i(col, row)
			var kind := sim.grid.kind(t)
			var color := Color("4b9550") if (col + row) % 2 == 0 else Color("52a058")
			if kind == "path":
				color = Color("b58a57")
			elif kind == "entrance":
				color = Color("8a6a44")
			elif kind == "exit":
				color = Color("5d3d2e")
			draw_rect(_rect(t, s), color)
			var c := (Vector2(t) + Vector2(0.5, 0.5)) * s
			if kind == "obstacle":
				if sim.grid.obstacle_kind(t) == "pine":
					draw_colored_polygon(PackedVector2Array([c + Vector2(0, -0.45) * s, c + Vector2(0.38, 0.4) * s, c + Vector2(-0.38, 0.4) * s]), Color("1d4d2b"))
				else:
					draw_circle(c, 0.38 * s, Color("8d939a"))
			elif kind == "exit":
				_text(c, "DEN", s * 0.3, Color.WHITE)
	for i in seen_trail:
		draw_rect(_rect(sim.grid.path[i], s).grow(-s * 0.08), Color(1.0, 0.35, 0.3, 0.55))


func _draw_marks(s: float) -> void:
	var colors := {"hidden": Color("3ddc84"), "risky": Color("ffd166"), "exposed": Color("ff5964")}
	for t: Vector2i in marks:
		var level: String = marks[t]
		var r := _rect(t, s).grow(-s * 0.06)
		draw_rect(r, Color(colors[level], 0.4))
		draw_rect(r, colors[level], false, s * (0.08 if t == preview_tile else 0.04))
		var c := r.get_center()
		match level:
			"hidden":
				# Leaf
				draw_colored_polygon(PackedVector2Array([c + Vector2(-0.22, 0.14) * s, c + Vector2(-0.08, -0.14) * s, c + Vector2(0.22, -0.18) * s, c + Vector2(0.1, 0.12) * s]), Color("0b5d2a"))
				draw_line(c + Vector2(-0.28, 0.22) * s, c + Vector2(0.1, -0.08) * s, Color("d8f3dc"), s * 0.03)
			"risky":
				_text(c, "?", s * 0.55, Color("5a3d00"))
			_:
				# Eye
				draw_arc(c + Vector2(0, 0.17) * s, 0.28 * s, -PI * 0.8, -PI * 0.2, 16, Color.WHITE, s * 0.05)
				draw_arc(c + Vector2(0, -0.17) * s, 0.28 * s, PI * 0.2, PI * 0.8, 16, Color.WHITE, s * 0.05)
				draw_circle(c, 0.09 * s, Color.WHITE)


func _draw_beams(s: float) -> void:
	if sim.fog_timer > 0.0:
		return
	for h in sim.humans:
		if h.recharge > 0.0:
			continue
		var sight: Dictionary = sim.data.enemies[h.type_id].sight
		var half := deg_to_rad(float(sight.halfAngle))
		var points := PackedVector2Array([h.pos * s])
		for i in 17:
			var a := h.heading - half + half * 2.0 * i / 16.0
			var d := Sight.ray_length(sim.grid, h.pos, a, float(sight.range))
			points.append((h.pos + Vector2.from_angle(a) * d) * s)
		var color := Color("ff5a5a") if h.target_uid != -1 else Color(String(sight.color))
		draw_colored_polygon(points, Color(color, 0.3))


func _draw_units(s: float) -> void:
	for unit in sim.units:
		var def: Dictionary = sim.data.cryptids[unit.type_id]
		var c := unit.pos * s
		if unit.uid == selected_uid:
			draw_arc(c, 0.45 * s, 0, TAU, 32, Color.WHITE, s * 0.05)
			if def.archetype == "cavalry":
				for t: Vector2i in sim.grid.roam_tiles(unit.anchor):
					draw_rect(_rect(t, s).grow(-s * 0.3), Color(1, 1, 1, 0.3))
		draw_circle(c, 0.34 * s, Color(String(def.color)))
		draw_arc(c, 0.34 * s, 0, TAU, 32, Color(String(def.accent)), s * 0.06)
		_text(c, CRYPTID_LETTERS.get(unit.type_id, "?"), s * 0.4, Color.WHITE)


func _draw_humans(s: float) -> void:
	for h in sim.humans:
		var def: Dictionary = sim.data.enemies[h.type_id]
		var c := h.pos * s
		draw_rect(Rect2(c - Vector2(0.2, 0.2) * s, Vector2(0.4, 0.4) * s), Color(String(def.color)))
		_text(c, String(def.name).split(" ")[-1].left(1), s * 0.3, Color.BLACK)
		draw_line(c, c + Vector2.from_angle(h.heading) * 0.3 * s, Color.BLACK, s * 0.06)
		var bar := Rect2(c + Vector2(-0.3, -0.36) * s, Vector2(0.6, 0.08) * s)
		draw_rect(bar, Color(0, 0, 0, 0.6))
		draw_rect(Rect2(bar.position, Vector2(bar.size.x * clampf(h.hp / h.max_hp, 0.0, 1.0), bar.size.y)), Color("7ae582"))
		var target := sim.find_unit(h.target_uid)
		if target != null:
			var filled := h.shutter / float(def.sight.shutter)
			draw_arc(target.pos * s, 0.44 * s, -PI / 2.0, -PI / 2.0 + TAU * filled, 32, Color("ff2e2e"), s * 0.1)


func _draw_effects(s: float) -> void:
	for a in attacks:
		draw_line(a.from * s, a.pos * s, Color("fff3b0"), s * 0.07)
	for p in popups:
		_text(p.pos * s + Vector2(0, -0.5 * s), p.text, s * 0.32, Color.WHITE)


func _text(at: Vector2, text: String, font_size: float, color: Color) -> void:
	var font := get_theme_default_font()
	var px := maxi(8, roundi(font_size))
	var extent := font.get_string_size(text, HORIZONTAL_ALIGNMENT_LEFT, -1, px)
	draw_string(font, at + Vector2(-extent.x / 2.0, px * 0.35), text, HORIZONTAL_ALIGNMENT_LEFT, -1, px, color)
