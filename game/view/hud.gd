class_name Hud
extends MarginContainer
## Everything around the board: status at the top, buttons at the bottom.

signal card_pressed(type_id: String)
signal fog_pressed
signal start_pressed
signal speed_pressed
signal mute_pressed
signal sell_pressed
signal move_pressed
signal done_pressed

# 96 canvas units is about 53 dp on a 400 dp wide phone.
const TOUCH := 96

var _wave: Label
var _pinecones: Label
var _clarity_text: Label
var _clarity_bar: ProgressBar
var _hint: Label
var _inspector: HBoxContainer
var _unit_name: Label
var _sell: Button
var _done: Button
var _move: Button
var _cards: Dictionary = {}
var _fog: Button
var _start: Button
var _speed: Button
var _mute: Button


func build(sim: Sim, board: BoardView) -> void:
	var column := VBoxContainer.new()
	add_child(column)

	var top := HBoxContainer.new()
	column.add_child(top)
	_wave = _label(top, 32)
	_wave.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_pinecones = _label(top, 32)

	_clarity_text = _label(column, 26)
	_clarity_bar = ProgressBar.new()
	_clarity_bar.show_percentage = false
	_clarity_bar.custom_minimum_size.y = 24
	column.add_child(_clarity_bar)

	_hint = _label(column, 24)
	_hint.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_hint.custom_minimum_size.y = 72

	board.size_flags_vertical = Control.SIZE_EXPAND_FILL
	column.add_child(board)

	# Always in the layout, so selecting a cryptid never moves the board.
	_inspector = HBoxContainer.new()
	_inspector.custom_minimum_size.y = TOUCH
	column.add_child(_inspector)
	_unit_name = _label(_inspector, 28)
	_unit_name.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_move = _button(_inspector, "Move", move_pressed.emit)
	_sell = _button(_inspector, "Sell", sell_pressed.emit)
	_done = _button(_inspector, "Done", done_pressed.emit)

	var cards := HBoxContainer.new()
	column.add_child(cards)
	for id: String in sim.data.cryptids:
		var def: Dictionary = sim.data.cryptids[id]
		var card := _button(cards, "%s\n%s - %d" % [def.name, def.badge, int(def.cost)], card_pressed.emit.bind(id))
		card.toggle_mode = true
		card.custom_minimum_size.y = 120
		card.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		_cards[id] = card

	var controls := HBoxContainer.new()
	column.add_child(controls)
	_fog = _button(controls, "Fog", fog_pressed.emit)
	_start = _button(controls, "Start", start_pressed.emit)
	_start.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_speed = _button(controls, "1x", speed_pressed.emit)
	_mute = _button(controls, "Sound", mute_pressed.emit)


func refresh(sim: Sim, state: Dictionary) -> void:
	_wave.text = "Wave %d / %d" % [mini(sim.wave_index + 1, sim.wave_count()), sim.wave_count()]
	_pinecones.text = "Pinecones: %d" % sim.pinecones
	var c := roundi(sim.clarity)
	var label := "Safe!" if c <= 10 else ("Blurry" if c <= 40 else ("Getting clear!" if c < 100 else "EXPOSED!"))
	_clarity_text.text = "Photo Clarity (keep it low!)  %d%% - %s" % [c, label]
	_clarity_bar.value = c
	_hint.text = state.hint

	for id: String in _cards:
		var card: Button = _cards[id]
		card.set_pressed_no_signal(state.placing == id)
		card.modulate.a = 1.0 if sim.pinecones >= int(sim.data.cryptids[id].cost) else 0.5

	if sim.fog_timer > 0.0:
		_fog.text = "Foggy %d" % ceili(sim.fog_timer)
	elif sim.fog_cooldown > 0.0:
		_fog.text = "Fog %d" % ceili(sim.fog_cooldown)
	else:
		_fog.text = "Fog Cloud"
	_fog.disabled = sim.phase != "wave" or sim.fog_cooldown > 0.0

	_start.disabled = sim.phase == "wave" or sim.phase == "wave_summary"
	match sim.phase:
		"prep":
			_start.text = "Start Wave %d" % int(sim.wave_def().waveNumber)
		"wave":
			_start.text = "Humans left: %d" % (sim.humans.size() + sim.pending.size())
		"victory", "game_over":
			_start.text = "Play Again"
		_:
			_start.text = "Checking photo..."
	_speed.text = "%dx" % state.speed
	_mute.text = "Muted" if state.muted else "Sound"

	var unit := sim.find_unit(state.selected)
	_inspector.modulate.a = 1.0 if unit != null else 0.0
	_sell.disabled = unit == null
	_done.disabled = unit == null
	if unit == null:
		_move.disabled = true
	else:
		var def: Dictionary = sim.data.cryptids[unit.type_id]
		_unit_name.text = def.name
		_sell.text = "Sell +%d" % sim.sell_refund(unit)
		_move.visible = def.archetype == "cavalry"
		_move.disabled = sim.phase == "wave" and unit.reposition_timer > 0.0
		_move.text = "Tap tile..." if state.moving else "Move"


func _label(parent: Node, font_size: int) -> Label:
	var label := Label.new()
	label.add_theme_font_size_override("font_size", font_size)
	parent.add_child(label)
	return label


func _button(parent: Node, text: String, on_press: Callable) -> Button:
	var button := Button.new()
	button.text = text
	button.focus_mode = Control.FOCUS_NONE
	button.custom_minimum_size = Vector2(TOUCH, TOUCH)
	button.add_theme_font_size_override("font_size", 26)
	button.pressed.connect(on_press)
	parent.add_child(button)
	return button
