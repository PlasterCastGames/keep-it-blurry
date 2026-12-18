class_name TestCase
extends RefCounted

var passed: int = 0
var failed: int = 0
var current: String = ""


func check(condition: bool, label: String) -> void:
	if condition:
		passed += 1
	else:
		failed += 1
		printerr("FAIL %s: %s" % [current, label])


func check_eq(actual: Variant, expected: Variant, label: String) -> void:
	check(actual == expected, "%s (got %s, want %s)" % [label, actual, expected])
