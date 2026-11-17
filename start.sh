#!/bin/sh
# Linux: run ./start.sh to start Trainer Hub.
cd "$(dirname "$0")/app" || exit 1
command -v node >/dev/null 2>&1 || { echo "Trainer Hub needs Node.js (https://nodejs.org). Install it, then run this again."; exit 1; }
echo "Starting Trainer Hub... keep this terminal open while you use it."
node server.js
