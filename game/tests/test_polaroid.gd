extends TestCase


func test_shows_result_and_the_right_button() -> void:
	var modal := PolaroidModal.new()
	var headlines: Dictionary = GameData.load_all().headlines
	modal.show_result(Clarity.summary(1, "t", 0.0, 0.0, headlines, "mothman"), false, false)
	check(modal.visible, "visible")
	check(modal.photo.texture != null, "photo loaded")
	check_eq(modal.button.text, "Next Wave", "continue")
	modal.show_result(Clarity.summary(1, "t", 100.0, 100.0, headlines, "nobody"), true, false)
	check_eq(modal.button.text, "Try Again", "lost")
	check(modal.photo.texture != null, "unknown cryptid falls back")
	modal.free()


func test_every_event_kind_has_a_sound() -> void:
	var sfx := Sfx.new()
	for kind: String in ["boulder", "beam", "claw", "defeated", "snap", "blinded", "fog"]:
		var stream := sfx.stream_for(kind)
		check(stream != null and stream.data.size() > 0, kind)
	sfx.free()


func test_blurrier_grades_keep_less_detail() -> void:
	var modal := PolaroidModal.new()
	var headlines: Dictionary = GameData.load_all().headlines
	var widths: Array[int] = []
	for clarity: float in [0.0, 25.0, 55.0, 100.0]:
		modal.show_result(Clarity.summary(1, "t", clarity, clarity, headlines, "bigfoot"), clarity >= 100.0, false)
		widths.append(modal.photo.texture.get_width())
	check(widths[0] < widths[1] and widths[1] < widths[2] and widths[2] < widths[3], "detail grows with clarity: %s" % str(widths))
	modal.free()
