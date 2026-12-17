class_name Clarity
extends RefCounted
## Photo grading.


static func tier(wave: int, total: int) -> String:
	if total >= 100:
		return "exposed"
	if wave <= 10:
		return "potato"
	if wave <= 40:
		return "blurry"
	return "tooClose"


static func summary(wave_number: int, wave_title: String, wave_clarity: float, total_clarity: float, headlines: Dictionary, featured_id: String) -> Dictionary:
	var wave := clampi(roundi(wave_clarity), 0, 100)
	var total := clampi(roundi(total_clarity), 0, 100)
	var key := tier(wave, total)
	var def: Dictionary = headlines[key]
	var lines: Array = def.headlines
	return {
		"waveNumber": wave_number,
		"waveTitle": wave_title,
		"waveClarity": wave,
		"totalClarity": total,
		"tier": key,
		"stars": int(def.stars),
		"rating": def.rating,
		"rarity": def.rarity,
		"headline": lines[(wave_number - 1) % lines.size()],
		"bonusPinecones": int(def.bonusPinecones),
		"featuredCryptidId": featured_id,
	}
