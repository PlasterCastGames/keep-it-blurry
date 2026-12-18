extends TestCase


func test_values() -> void:
	var d := GameData.load_all()
	check_eq(int(d.cryptids.bigfoot.minPathDist), 1, "bigfoot min")
	check_eq(int(d.cryptids.bigfoot.maxPathDist), 1, "bigfoot max")
	check_eq(int(d.map.obstacles.size()), 11, "obstacles")
	check_eq(float(d.enemies.birdwatcher.sight.range), 3.8, "birdwatcher range")
	check_eq(d.enemies.tourist.sight.shape, "cone", "shape")


func test_exports_leave_out_web_prototype_files() -> void:
	var presets := ConfigFile.new()
	presets.load("res://export_presets.cfg")
	for section: String in ["preset.0", "preset.1"]:
		var excluded: String = presets.get_value(section, "exclude_filter", "")
		for pattern: String in ["node_modules/*", "dist/*", "package.json", "package-lock.json", "tsconfig.json", "game/tests/*"]:
			check(excluded.contains(pattern), "%s excludes %s" % [section, pattern])
