class_name PolaroidModal
extends ColorRect
## The end-of-wave photo.

signal continued

# Pixels of detail left across the photo, by grade. Exposed shows the original.
const DETAIL_WIDTH := {"potato": 28, "blurry": 56, "tooClose": 140}

var photo: TextureRect
var button: Button
var _headline: Label
var _stars: Label
var _rating: Label
var _sub: Label


func _init() -> void:
	color = Color(0, 0, 0, 0.75)
	set_anchors_preset(Control.PRESET_FULL_RECT)
	visible = false
	var centre := CenterContainer.new()
	centre.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(centre)
	var card := PanelContainer.new()
	var paper := StyleBoxFlat.new()
	paper.bg_color = Color("24332b")
	paper.set_content_margin_all(20)
	paper.set_corner_radius_all(16)
	card.add_theme_stylebox_override("panel", paper)
	centre.add_child(card)
	var column := VBoxContainer.new()
	column.custom_minimum_size.x = 600
	card.add_child(column)
	photo = TextureRect.new()
	photo.custom_minimum_size = Vector2(600, 440)
	photo.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	photo.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	column.add_child(photo)
	_headline = _label(column, 34)
	_stars = _label(column, 44)
	_rating = _label(column, 28)
	_sub = _label(column, 24)
	button = Button.new()
	button.custom_minimum_size.y = 96
	button.add_theme_font_size_override("font_size", 30)
	button.pressed.connect(_on_pressed)
	column.add_child(button)


func show_result(summary: Dictionary, lost: bool, final_wave: bool) -> void:
	var path := "res://assets/art/polaroid-%s.jpg" % summary.featuredCryptidId
	if not ResourceLoader.exists(path):
		path = "res://assets/art/polaroid-bigfoot.jpg"
	photo.texture = _degrade(load(path), summary.tier)
	_headline.text = "\"%s\"" % summary.headline
	var stars: int = summary.stars
	_stars.text = "★".repeat(stars) + "☆".repeat(3 - stars)
	_rating.text = "%s - %s" % [summary.rating, summary.rarity]
	if lost:
		_sub.text = "Clarity hit 100%! Try hiding, Fog Cloud or Mothman."
		button.text = "Try Again"
	else:
		_sub.text = "Wave Clarity: %d%%   Bonus +%d Pinecones" % [summary.waveClarity, summary.bonusPinecones]
		button.text = "Finish Run!" if final_wave else "Next Wave"
	button.disabled = false
	visible = true


func _degrade(texture: Texture2D, tier: String) -> Texture2D:
	if not DETAIL_WIDTH.has(tier):
		return texture
	var image := texture.get_image()
	if image.is_compressed():
		image.decompress()
	var width: int = DETAIL_WIDTH[tier]
	@warning_ignore("integer_division")
	image.resize(width, maxi(1, width * image.get_height() / image.get_width()), Image.INTERPOLATE_BILINEAR)
	# Scaled back up by the TextureRect, the lost detail reads as blur.
	return ImageTexture.create_from_image(image)


func _on_pressed() -> void:
	# A double tap must not count twice.
	button.disabled = true
	visible = false
	continued.emit()


func _label(parent: Node, font_size: int) -> Label:
	var label := Label.new()
	label.add_theme_font_size_override("font_size", font_size)
	label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	parent.add_child(label)
	return label
