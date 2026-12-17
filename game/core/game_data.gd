class_name GameData
extends RefCounted
## Loads the data tables in assets/data.

const DIR := "res://assets/data/"


static func load_all() -> Dictionary:
	return {
		"map": _read("map-whispering-pines.json"),
		"cryptids": _by_id(_read("cryptids.json")),
		"enemies": _by_id(_read("enemies.json")),
		"headlines": _read("headlines.json"),
	}


static func _read(file: String) -> Variant:
	var value: Variant = JSON.parse_string(FileAccess.get_file_as_string(DIR + file))
	assert(value != null, "Bad or missing data file: " + file)
	return value


static func _by_id(list: Array) -> Dictionary:
	var result := {}
	for entry: Dictionary in list:
		result[entry.id] = entry
	return result
