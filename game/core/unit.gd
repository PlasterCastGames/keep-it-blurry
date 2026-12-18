class_name Unit
extends RefCounted
## A placed cryptid.

var uid: int = 0
var type_id: String = ""
var anchor: Vector2i = Vector2i.ZERO
var pos: Vector2 = Vector2.ZERO
var attack_timer: float = 0.0
var reposition_timer: float = 0.0
var move_path: Array[Vector2i] = []
var facing: int = 1
