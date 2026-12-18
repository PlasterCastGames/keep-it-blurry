#!/usr/bin/env bash
# Runs the Godot tests. A GDScript error only aborts one function, so also fail on any in the output.
cd "$(dirname "$0")/../.." || exit 1
GODOT="${GODOT:-$(command -v godot || echo "$HOME/.local/bin/godot")}"
# These folders are not in git, so recreate the markers that hide them from Godot.
for d in node_modules dist build; do [ -d "$d" ] && touch "$d/.gdignore"; done
"$GODOT" --headless --path . --import >/dev/null 2>&1
out=$("$GODOT" --headless --path . -s res://game/tests/run.gd 2>&1)
status=$?
echo "$out"
grep -qE 'SCRIPT ERROR|Parse Error|^ERROR:' <<<"$out" && status=1
exit $status
