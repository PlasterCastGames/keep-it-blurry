class_name Sim
extends RefCounted
## The whole game state. The view calls these and drains `events`.

const MAX_STEP := 0.05
const FOG_COOLDOWN := 16.0
const FOG_DURATION := 4.5
const FOG_CLARITY := 6.0
const FOG_SLOW := 0.65
const REPOSITION_COOLDOWN := 2.5
const BLIND_TIME := 1.5

var data: Dictionary
var grid: Grid
var phase: String = "prep"
var units: Array[Unit] = []
var humans: Array[Human] = []
var pending: Array[Dictionary] = []
var pinecones: int = 0
var clarity: float = 0.0
var wave_clarity: float = 0.0
var wave_index: int = 0
var wave_elapsed: float = 0.0
var fog_cooldown: float = 0.0
var fog_timer: float = 0.0
var last_polaroid: Dictionary = {}
var polaroid_history: Array[Dictionary] = []
var events: Array[Dictionary] = []
var _next_uid: int = 1


func _init(game_data: Dictionary) -> void:
	data = game_data
	grid = Grid.build(data.map)
	pinecones = int(data.map.startingPinecones)


func wave_count() -> int:
	return data.map.waves.size()


func wave_def() -> Dictionary:
	return data.map.waves[mini(wave_index, wave_count() - 1)]


## The human types the coming (or current) wave brings.
func next_wave_cameras() -> Array[Dictionary]:
	var result: Array[Dictionary] = []
	var seen := {}
	for group: Dictionary in wave_def().spawns:
		if not seen.has(group.enemyId):
			seen[group.enemyId] = true
			result.append(data.enemies[group.enemyId])
	return result


func next_wave_sights() -> Array[Dictionary]:
	var result: Array[Dictionary] = []
	for camera in next_wave_cameras():
		result.append(camera.sight)
	return result


func find_unit(uid: int) -> Unit:
	for unit in units:
		if unit.uid == uid:
			return unit
	return null


func occupied(ignore_uid: int = -1) -> Array[Vector2i]:
	var result: Array[Vector2i] = []
	for unit in units:
		if unit.uid != ignore_uid:
			result.append(unit.anchor)
	return result


func place(type_id: String, t: Vector2i) -> Unit:
	if phase == "game_over" or phase == "victory":
		return null
	var def: Dictionary = data.cryptids[type_id]
	if pinecones < int(def.cost) or not grid.can_place(def, occupied(), t):
		return null
	pinecones -= int(def.cost)
	var unit := Unit.new()
	unit.uid = _alloc_uid()
	unit.type_id = type_id
	unit.anchor = t
	unit.pos = _center(t)
	units.append(unit)
	return unit


func sell_refund(unit: Unit) -> int:
	var cost := int(data.cryptids[unit.type_id].cost)
	return cost if phase == "prep" else roundi(cost * 0.75)


func sell(uid: int) -> int:
	var unit := find_unit(uid)
	if unit == null:
		return 0
	var refund := sell_refund(unit)
	pinecones += refund
	units.erase(unit)
	return refund


func reposition_tiles(unit: Unit) -> Array[Vector2i]:
	var result: Array[Vector2i] = []
	var def: Dictionary = data.cryptids[unit.type_id]
	if def.archetype != "cavalry":
		return result
	var taken := occupied(unit.uid)
	for t: Vector2i in grid.reachable(unit.anchor, int(def.repositionRadius)):
		if t != unit.anchor and grid.can_place(def, taken, t):
			result.append(t)
	return result


func reposition(uid: int, t: Vector2i) -> bool:
	var unit := find_unit(uid)
	if unit == null or (phase == "wave" and unit.reposition_timer > 0.0):
		return false
	if not reposition_tiles(unit).has(t):
		return false
	unit.anchor = t
	if phase == "wave":
		unit.move_path = grid.find_path(Vector2i(unit.pos.floor()), t)
		unit.reposition_timer = REPOSITION_COOLDOWN
	else:
		_snap_home(unit)
	return true


func start_wave() -> bool:
	if phase != "prep" or wave_index >= wave_count():
		return false
	pending.clear()
	for group: Dictionary in wave_def().spawns:
		for i in int(group.count):
			pending.append({"type_id": group.enemyId, "at": float(group.delay) + i * float(group.interval)})
	pending.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return a.at < b.at)
	wave_elapsed = 0.0
	wave_clarity = 0.0
	last_polaroid = {}
	phase = "wave"
	return true


func acknowledge_polaroid() -> void:
	if phase != "wave_summary":
		return
	wave_index += 1
	if wave_index >= wave_count():
		phase = "victory"
		return
	phase = "prep"
	for unit in units:
		_snap_home(unit)
		unit.reposition_timer = 0.0


func fog() -> bool:
	if phase != "wave" or fog_cooldown > 0.0:
		return false
	fog_cooldown = FOG_COOLDOWN
	fog_timer = FOG_DURATION
	clarity = maxf(0.0, clarity - FOG_CLARITY)
	wave_clarity = maxf(0.0, wave_clarity - FOG_CLARITY)
	_emit("fog", Vector2(grid.cols, grid.rows) / 2.0, "FOG CLOUD!")
	for h in humans:
		if h.target_uid != -1:
			_blind(h)
		h.clear_shot()
	return true


func step(dt: float) -> void:
	if phase != "wave":
		return
	# A phone call or app switch must not fast-forward the wave.
	dt = minf(dt, MAX_STEP)
	wave_elapsed += dt
	fog_cooldown = maxf(0.0, fog_cooldown - dt)
	fog_timer = maxf(0.0, fog_timer - dt)

	while not pending.is_empty() and float(pending[0].at) <= wave_elapsed:
		_spawn(pending.pop_front().type_id)

	_step_humans(dt)
	if phase != "wave":
		return

	for unit in units:
		_step_unit(unit, dt)

	for i in range(humans.size() - 1, -1, -1):
		var h := humans[i]
		if h.hp <= 0.0:
			var reward := int(data.enemies[h.type_id].reward)
			pinecones += reward
			_emit("defeated", h.pos, "+%d" % reward)
			humans.remove_at(i)

	if pending.is_empty() and humans.is_empty():
		_finish_wave()


func _step_humans(dt: float) -> void:
	var targets := {}
	for unit in units:
		targets[unit.uid] = unit.pos
	var path := grid.path
	var i := humans.size() - 1
	while i >= 0:
		var h := humans[i]
		var def: Dictionary = data.enemies[h.type_id]
		if h.slow_timer > 0.0:
			h.slow_timer = maxf(0.0, h.slow_timer - dt)
			if h.slow_timer == 0.0:
				h.slow_factor = 1.0

		# The beam holds still while a shot is lining up.
		if h.target_uid == -1:
			var ahead: Vector2i = path[mini(h.path_index + 1, path.size() - 1)]
			var travel := Vector2(ahead - path[h.path_index]).angle()
			h.heading = Sight.sweep_heading(travel, wave_elapsed, h.uid)

		if fog_timer > 0.0:
			h.recharge = maxf(0.0, h.recharge - dt)
		elif h.watch(dt, grid, def.sight, targets):
			_add_clarity(float(def.sight.clarity), h.pos, "SNAP!")
			if phase != "wave":
				return

		if not (bool(def.sight.stops) and h.target_uid != -1):
			var fog_slow := FOG_SLOW if fog_timer > 0.0 else 1.0
			h.path_progress += float(def.speed) * h.slow_factor * fog_slow * dt
			while h.path_progress >= 1.0 and h.path_index < path.size() - 1:
				h.path_progress -= 1.0
				h.path_index += 1
			if h.path_index >= path.size() - 1:
				humans.remove_at(i)
				_add_clarity(float(def.leakClarity), _center(path.back()), "EXPOSED!")
				if phase != "wave":
					return
			else:
				h.pos = _center(path[h.path_index]).lerp(_center(path[h.path_index + 1]), h.path_progress)
		i -= 1


func _step_unit(unit: Unit, dt: float) -> void:
	var def: Dictionary = data.cryptids[unit.type_id]
	unit.reposition_timer = maxf(0.0, unit.reposition_timer - dt)
	if def.archetype == "cavalry":
		_roam(unit, def, dt)

	unit.attack_timer = maxf(0.0, unit.attack_timer - dt)
	if unit.attack_timer > 0.0:
		return

	var target: Human = null
	var best := -INF
	for h in humans:
		if h.hp <= 0.0 or unit.pos.distance_to(h.pos) > float(def.range):
			continue
		var score := h.path_index + h.path_progress
		if h.target_uid != -1:
			score += 500.0 if def.resetsFocus else 80.0
		if score > best:
			best = score
			target = h
	if target == null:
		return

	unit.attack_timer = float(def.attackCooldown)
	unit.facing = 1 if target.pos.x >= unit.pos.x else -1
	var kind := "claw"
	if unit.type_id == "bigfoot":
		kind = "boulder"
	elif unit.type_id == "mothman":
		kind = "beam"
	events.append({"kind": kind, "pos": target.pos, "from": unit.pos, "text": ""})

	var splash := float(def.splashRadius)
	if splash > 0.0:
		var centre := target.pos
		for h in humans:
			if h.hp > 0.0 and centre.distance_to(h.pos) <= splash:
				_damage(h, def)
	else:
		_damage(target, def)


func _roam(unit: Unit, def: Dictionary, dt: float) -> void:
	var cell := Vector2i(unit.pos.floor())
	var zone := grid.roam_tiles(unit.anchor)
	var best_tile := unit.anchor
	var best := -INF
	for h in humans:
		var nearest := unit.anchor
		var nearest_dist := INF
		for t: Vector2i in zone:
			var d := _center(t).distance_to(h.pos)
			if d < nearest_dist:
				nearest_dist = d
				nearest = t
		if nearest_dist <= float(def.range) + 1.25:
			var score := h.path_index + h.path_progress - nearest_dist * 1.5
			if h.target_uid != -1:
				score += 20.0
			if score > best:
				best = score
				best_tile = nearest

	var goal: Vector2i = cell if unit.move_path.is_empty() else unit.move_path.back()
	if goal != best_tile:
		unit.move_path = grid.find_path(cell, best_tile)

	var remaining := float(def.moveSpeed) * dt
	while remaining > 0.0 and not unit.move_path.is_empty():
		var next := _center(unit.move_path[0])
		var dist := unit.pos.distance_to(next)
		if absf(next.x - unit.pos.x) > 0.01:
			unit.facing = 1 if next.x >= unit.pos.x else -1
		unit.pos = unit.pos.move_toward(next, remaining)
		if dist <= remaining:
			unit.move_path.pop_front()
		remaining -= dist


func _damage(h: Human, def: Dictionary) -> void:
	h.hp -= float(def.damage)
	if float(def.slowDuration) > 0.0 and float(def.slowFactor) < 1.0:
		h.slow_factor = minf(h.slow_factor, float(def.slowFactor))
		h.slow_timer = maxf(h.slow_timer, float(def.slowDuration))
	if def.resetsFocus and h.target_uid != -1:
		_blind(h)


func _blind(h: Human) -> void:
	h.clear_shot()
	h.recharge = BLIND_TIME
	_emit("blinded", h.pos, "BLINDED!")


func _spawn(type_id: String) -> void:
	var def: Dictionary = data.enemies[type_id]
	var h := Human.new()
	h.uid = _alloc_uid()
	h.type_id = type_id
	h.hp = float(def.maxHp)
	h.max_hp = h.hp
	h.pos = _center(grid.path[0])
	humans.append(h)


func _add_clarity(amount: float, at: Vector2, label: String) -> void:
	clarity = minf(100.0, clarity + amount)
	wave_clarity = minf(100.0, wave_clarity + amount)
	_emit("snap", at, "%s +%d%%" % [label, roundi(amount)])
	if clarity >= 100.0:
		var featured := "bigfoot" if units.is_empty() else units[0].type_id
		last_polaroid = _summary(100.0, 100.0, featured)
		phase = "game_over"


func _finish_wave() -> void:
	var featured := "bigfoot" if units.is_empty() else units[wave_index % units.size()].type_id
	last_polaroid = _summary(wave_clarity, clarity, featured)
	pinecones += int(last_polaroid.bonusPinecones)
	polaroid_history.append(last_polaroid)
	phase = "wave_summary"


func _summary(wave: float, total: float, featured: String) -> Dictionary:
	var def := wave_def()
	return Clarity.summary(int(def.waveNumber), def.title, wave, total, data.headlines, featured)


func _snap_home(unit: Unit) -> void:
	unit.pos = _center(unit.anchor)
	unit.move_path.clear()


func _emit(kind: String, at: Vector2, text: String) -> void:
	events.append({"kind": kind, "pos": at, "text": text})


func _center(t: Vector2i) -> Vector2:
	return Vector2(t) + Vector2(0.5, 0.5)


func _alloc_uid() -> int:
	_next_uid += 1
	return _next_uid - 1
