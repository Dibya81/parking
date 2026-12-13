#!/bin/bash
# Nillu demo — starts a local web server and opens the site.
cd "$(dirname "$0")"
PORT=5173
IP=$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null)
echo ""
echo "  nillu. is running"
echo "  Laptop:              http://localhost:$PORT"
[ -n "$IP" ] && echo "  Phone (same Wi-Fi):  http://$IP:$PORT"
echo "  Stop: press Ctrl+C or close this window"
echo ""
(sleep 1; open "http://localhost:$PORT") &
if command -v python3 >/dev/null 2>&1; then
  python3 -m http.server $PORT --bind 0.0.0.0
else
  npx --yes serve -l tcp://0.0.0.0:$PORT .
fi
