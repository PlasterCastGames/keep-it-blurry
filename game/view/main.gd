extends Control
## Wires the simulation to the board and HUD.

var sim: Sim
var board: BoardView
var hud: Hud
var placing: String = "bigfoot"
var selected: int = -1
var moving: bool = false
var speed: int = 1
var modal: PolaroidModal
var sfx: Sfx
var _flash: String = ""
var _flash_time: float = 0.0
var _marks_key: String = ""
var _peaks: Dictionary = {}
var _photo_shown: bool = false


func _ready() -> void:
	set_anchors_preset(Control.PRESET_FULL_RECT)
	var background := ColorRect.new()
	background.color = Color("1f3a2b")
	background.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(background)
	sfx = Sfx.new()
	add_child(sfx)
	new_game()
	get_viewport().size_changed.connect(_apply_safe_area)


func new_game() -> void:
	if hud != null:
		hud.queue_free()
		modal.queue_free()
	sim = Sim.new(GameData.load_all())
	board = BoardView.new()
	board.setup(sim)
	board.tile_tapped.connect(_on_tile)
	hud = Hud.new()
	hud.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(hud)
	hud.build(sim, board)
	modal = PolaroidModal.new()
	add_child(modal)
	modal.continued.connect(_on_continued)
	_photo_shown = false
	hud.card_pressed.connect(_on_card)
	hud.fog_pressed.connect(_on_fog)
	hud.start_pressed.connect(_on_start)
	hud.speed_pressed.connect(func() -> void: speed = 2 if speed == 1 else 1)
	hud.mute_pressed.connect(func() -> void: sfx.muted = not sfx.muted)
	hud.sell_pressed.connect(_on_sell)
	hud.move_pressed.connect(func() -> void: moving = not moving)
	hud.done_pressed.connect(_clear_selection)
	placing = "bigfoot"
	_marks_key = ""
	_peaks = {}
	_clear_selection()
	_apply_safe_area()


func _apply_safe_area() -> void:
	var margins := {"left": 16.0, "top": 16.0, "right": 16.0, "bottom": 16.0}
	if OS.has_feature("mobile"):
		# The safe area comes in screen pixels; convert to canvas units.
		var screen := Vector2(DisplayServer.window_get_size())
		var safe := Rect2(DisplayServer.get_display_safe_area())
		var unit_scale := get_viewport_rect().size.x / screen.x
		margins.left += maxf(0.0, safe.position.x) * unit_scale
		margins.top += maxf(0.0, safe.position.y) * unit_scale
		margins.right += maxf(0.0, screen.x - safe.end.x) * unit_scale
		margins.bottom += maxf(0.0, screen.y - safe.end.y) * unit_scale
	for side: String in margins:
		hud.add_theme_constant_override("margin_" + side, roundi(margins[side]))


func _process(delta: float) -> void:
	# Run twice for 2x rather than doubling dt, which the step caps.
	for i in speed:
		sim.step(delta)
	for event in sim.events:
		_on_event(event)
	sim.events.clear()
	_flash_time -= delta
	if sim.find_unit(selected) == null:
		selected = -1
		moving = false
	if not _photo_shown and (sim.phase == "wave_summary" or sim.phase == "game_over"):
		_photo_shown = true
		modal.show_result(sim.last_polaroid, sim.phase == "game_over", sim.wave_index + 1 >= sim.wave_count())
	_refresh_marks()
	board.selected_uid = selected
	board.animate(delta)
	hud.refresh(sim, {
		"hint": _flash if _flash_time > 0.0 else _default_hint(),
		"placing": placing,
		"selected": selected,
		"moving": moving,
		"speed": speed,
		"muted": sfx.muted,
	})


func _on_event(event: Dictionary) -> void:
	board.add_event(event)
	sfx.play(event.kind)


func _on_continued() -> void:
	if sim.phase == "game_over":
		new_game()
		return
	sim.acknowledge_polaroid()
	_photo_shown = false


func flash(message: String, seconds: float = 2.4) -> void:
	_flash = message
	_flash_time = seconds


func _default_hint() -> String:
	if sim.phase == "victory":
		return "Sanctuary saved! The humans only got blurry photos!"
	if sim.phase == "game_over":
		return "Oh no! They got a clear photo!"
	if moving:
		return "Tap a marked tile to move the camp."
	if placing != "":
		return "Leaf = hidden, ? = risky, eye = exposed. Tap once to check, again to place."
	if sim.phase == "prep":
		return "Tap a cryptid to move or sell it, or start the wave."
	return "Stay out of the camera beams! Trees and rocks block them."


## Recomputes the preview only when what it depends on changes.
func _refresh_marks() -> void:
	var mover := sim.find_unit(selected) if moving else null
	var type_id := mover.type_id if mover != null else placing
	if type_id == "" or sim.phase == "victory" or sim.phase == "game_over":
		type_id = ""
	var key := "%s|%d|%s|%s" % [type_id, sim.wave_index, sim.occupied(), selected if moving else -1]
	if key == _marks_key:
		return
	_marks_key = key
	board.marks = {}
	board.preview_tile = BoardView.NO_TILE
	board.seen_trail = []
	if type_id == "":
		return
	var tiles: Array[Vector2i]
	if mover != null:
		tiles = sim.reposition_tiles(mover)
	else:
		tiles = sim.grid.valid_placements(sim.data.cryptids[type_id], sim.occupied())
	var cameras := sim.next_wave_cameras()
	var slow := float(sim.data.cryptids[type_id].slowFactor)
	for t in tiles:
		var cached := "%d|%s|%s" % [sim.wave_index, slow, t]
		if not _peaks.has(cached):
			_peaks[cached] = Exposure.peak(sim.grid, cameras, t, slow)
		board.marks[t] = Exposure.level(_peaks[cached])


func _on_card(type_id: String) -> void:
	placing = "" if placing == type_id else type_id
	selected = -1
	moving = false
	if placing != "":
		var def: Dictionary = sim.data.cryptids[type_id]
		flash("%s: %s" % [def.name, def.tagline], 3.0)
	_refresh_marks()


func _on_tile(t: Vector2i) -> void:
	for unit in sim.units:
		if unit.anchor == t or Vector2i(unit.pos.floor()) == t:
			selected = unit.uid
			placing = ""
			moving = false
			return
	if (moving or placing != "") and board.marks.has(t):
		if board.preview_tile != t:
			# First tap: show which parts of the trail can see this tile.
			board.preview_tile = t
			board.seen_trail = Exposure.seen_from(sim.grid, sim.next_wave_sights(), t)
		elif moving:
			if sim.reposition(selected, t):
				moving = false
				flash("Moved to a new hunting camp!")
		elif sim.place(placing, t) != null:
			flash("%s is ready to keep it blurry!" % sim.data.cryptids[placing].name, 1.8)
			if sim.pinecones < int(sim.data.cryptids[placing].cost):
				placing = ""
		else:
			flash("Not enough Pinecones!")
		return
	if placing != "":
		flash("Tap one of the marked tiles.")
	else:
		_clear_selection()


func _on_fog() -> void:
	if sim.fog():
		flash("FOG CLOUD! Cameras blinded!")


func _on_start() -> void:
	if sim.phase == "victory" or sim.phase == "game_over":
		new_game()
		return
	if sim.units.is_empty():
		flash("Place at least one cryptid first!")
		return
	if sim.start_wave():
		placing = ""
		_clear_selection()
		flash("Wave %d: %s!" % [int(sim.wave_def().waveNumber), sim.wave_def().title])


func _on_sell() -> void:
	var refund := sim.sell(selected)
	_clear_selection()
	flash("Refunded %d Pinecones." % refund)


func _clear_selection() -> void:
	selected = -1
	moving = false
