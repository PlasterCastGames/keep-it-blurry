#!/usr/bin/env bash
# Phone preview of the Godot web build.
#   scripts/web-preview.sh export   re-export the game (the running preview serves it right away)
#   scripts/web-preview.sh up       (re)start the preview server in Docker; comes back after reboots
#   scripts/web-preview.sh url      print the addresses to open on a phone
set -euo pipefail
cd "$(dirname "$0")/.."

GODOT="${GODOT:-$(command -v godot || echo "$HOME/.local/bin/godot")}"
NAME=kib-web
PORT=8443
CERTS="$HOME/.local/share/kib-web"

addresses() {
	ip -4 -o addr show scope global | awk '{print $2, $4}' | grep -vE '^(docker|br-|veth)' | cut -d' ' -f2 | cut -d/ -f1
}

print_urls() {
	echo "Open on your phone (accept the certificate warning once):"
	addresses | sed "s|^|  https://|; s|\$|:$PORT|"
}

export_web() {
	mkdir -p build/web
	touch build/.gdignore
	"$GODOT" --headless --path . --import >/dev/null 2>&1
	"$GODOT" --headless --path . --export-debug "Web" build/web/index.html
	test -s build/web/index.pck
	echo "Exported build/web"
	print_urls
}

make_cert() {
	# A new certificate if there is none or it expires within 5 days.
	if [ -f "$CERTS/cert.pem" ] && openssl x509 -checkend 432000 -noout -in "$CERTS/cert.pem" >/dev/null; then
		return
	fi
	mkdir -p "$CERTS"
	local san="DNS:localhost"
	for ip in $(addresses); do san="$san,IP:$ip"; done
	openssl req -x509 -newkey rsa:2048 -nodes -days 30 -keyout "$CERTS/key.pem" -out "$CERTS/cert.pem" \
		-subj "/CN=keep-it-blurry" -addext "subjectAltName=$san" 2>/dev/null
	echo "Made a new 30-day certificate."
}

up() {
	make_cert
	cat >"$CERTS/nginx.conf" <<'CONF'
server {
    listen 443 ssl;
    ssl_certificate /certs/cert.pem;
    ssl_certificate_key /certs/key.pem;
    root /usr/share/nginx/html;
    add_header Cache-Control "no-store";
}
CONF
	mkdir -p build/web
	docker rm -f "$NAME" >/dev/null 2>&1 || true
	docker run -d --restart unless-stopped --name "$NAME" -p "$PORT:443" \
		-v "$PWD/build/web:/usr/share/nginx/html:ro" \
		-v "$CERTS:/certs:ro" \
		-v "$CERTS/nginx.conf:/etc/nginx/conf.d/default.conf:ro" \
		nginx:alpine >/dev/null
	echo "Preview server running."
	print_urls
}

case "${1:-}" in
	export) export_web ;;
	up) up ;;
	url) print_urls ;;
	*) echo "usage: $0 export|up|url" >&2; exit 2 ;;
esac
