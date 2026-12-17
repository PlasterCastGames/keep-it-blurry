extends TestCase


func test_values() -> void:
	var d := GameData.load_all()
	check_eq(int(d.cryptids.bigfoot.minPathDist), 1, "bigfoot min")
	check_eq(int(d.cryptids.bigfoot.maxPathDist), 1, "bigfoot max")
	check_eq(int(d.map.obstacles.size()), 11, "obstacles")
	check_eq(float(d.enemies.birdwatcher.sight.range), 3.8, "birdwatcher range")
	check_eq(d.enemies.tourist.sight.shape, "cone", "shape")
