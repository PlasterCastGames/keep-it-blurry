extends SceneTree
## Runs every test_* method in every game/tests/test_*.gd.

const DIR := "res://game/tests/"


func _init() -> void:
	var passed := 0
	var failed := 0
	for file: String in DirAccess.get_files_at(DIR):
		if not (file.begins_with("test_") and file.ends_with(".gd")) or file == "test_case.gd":
			continue
		var script: GDScript = load(DIR + file)
		if script == null or not script.can_instantiate():
			printerr("FAIL cannot load ", file)
			failed += 1
			continue
		var case: TestCase = script.new()
		for method: Dictionary in script.get_script_method_list():
			var method_name: String = method.name
			if not method_name.begins_with("test_"):
				continue
			case.current = "%s.%s" % [file, method_name]
			var before := case.passed + case.failed
			case.call(method_name)
			if case.passed + case.failed == before:
				printerr("FAIL %s: made no checks" % case.current)
				failed += 1
		passed += case.passed
		failed += case.failed
	print("%d passed, %d failed" % [passed, failed])
	quit(1 if failed > 0 else 0)
