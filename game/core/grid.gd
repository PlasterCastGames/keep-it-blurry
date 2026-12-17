class_name Grid
extends RefCounted
## The tile map: placement rules and ground movement.

const DIRS: Array[Vector2i] = [Vector2i.RIGHT, Vector2i.LEFT, Vector2i.DOWN, Vector2i.UP]

var cols: int
var rows: int
var path: Array[Vector2i] = []
var _kinds: Dictionary = {}
var _obstacle_kinds: Dictionary = {}
var _dist: Dictionary = {}


static func build(map: Dictionary) -> Grid:
	var grid := Grid.new()
	grid.cols = int(map.cols)
	grid.rows = int(map.rows)
	for row in grid.rows:
		for col in grid.cols:
			grid._kinds[Vector2i(col, row)] = "grass"
	for p: Dictionary in map.path:
		grid.path.append(Vector2i(int(p.col), int(p.row)))
	for t: Vector2i in grid.path:
		grid._kinds[t] = "path"
	grid._kinds[grid.path.front()] = "entrance"
	grid._kinds[grid.path.back()] = "exit"
	for o: Dictionary in map.obstacles:
		var t := Vector2i(int(o.col), int(o.row))
		grid._kinds[t] = "obstacle"
		grid._obstacle_kinds[t] = String(o.kind)
	for t: Vector2i in grid._kinds:
		var best := 9999
		for p: Vector2i in grid.path:
			best = mini(best, _steps(t, p))
		grid._dist[t] = best
	return grid


static func _steps(a: Vector2i, b: Vector2i) -> int:
	return absi(a.x - b.x) + absi(a.y - b.y)


func kind(t: Vector2i) -> String:
	return _kinds.get(t, "")


func obstacle_kind(t: Vector2i) -> String:
	return _obstacle_kinds.get(t, "")


func dist_from_path(t: Vector2i) -> int:
	return _dist.get(t, 9999)


func can_place(def: Dictionary, occupied: Array[Vector2i], t: Vector2i) -> bool:
	if kind(t) != "grass" or occupied.has(t):
		return false
	var d := dist_from_path(t)
	return d >= int(def.minPathDist) and d <= int(def.maxPathDist)


func valid_placements(def: Dictionary, occupied: Array[Vector2i]) -> Array[Vector2i]:
	var result: Array[Vector2i] = []
	for row in rows:
		for col in cols:
			if can_place(def, occupied, Vector2i(col, row)):
				result.append(Vector2i(col, row))
	return result


func is_walkable(t: Vector2i) -> bool:
	return kind(t) == "grass" or kind(t) == "path"


func reachable(origin: Vector2i, steps: int) -> Array[Vector2i]:
	var result: Array[Vector2i] = [origin]
	var depth := {origin: 0}
	var i := 0
	while i < result.size():
		var current := result[i]
		i += 1
		if depth[current] >= steps:
			continue
		for dir: Vector2i in DIRS:
			var next := current + dir
			if not depth.has(next) and is_walkable(next):
				depth[next] = depth[current] + 1
				result.append(next)
	return result


## Shortest walk avoiding obstacles, excluding start and including goal.
func find_path(start: Vector2i, goal: Vector2i) -> Array[Vector2i]:
	var result: Array[Vector2i] = []
	if start == goal or not is_walkable(goal):
		return result
	var parent := {start: start}
	var queue: Array[Vector2i] = [start]
	var i := 0
	while i < queue.size():
		var current := queue[i]
		i += 1
		for dir: Vector2i in DIRS:
			var next := current + dir
			if parent.has(next) or not is_walkable(next):
				continue
			parent[next] = current
			if next == goal:
				var cursor := goal
				while cursor != start:
					result.push_front(cursor)
					cursor = parent[cursor]
				return result
			queue.append(next)
	return result


## Cavalry can always dash from camp to the trail, but the further back the camp,
## the shorter the stretch of trail it covers.
func roam_tiles(anchor: Vector2i) -> Array[Vector2i]:
	var depth := dist_from_path(anchor)
	var stretch := maxi(1, 4 - depth)
	var home := _nearest_path_index(anchor)
	return reachable(anchor, depth + stretch - 1).filter(
		func(t: Vector2i) -> bool:
			return dist_from_path(t) <= depth and absi(_nearest_path_index(t) - home) <= stretch
	)


func _nearest_path_index(t: Vector2i) -> int:
	var best := 0
	for i in path.size():
		if _steps(t, path[i]) < _steps(t, path[best]):
			best = i
	return best
