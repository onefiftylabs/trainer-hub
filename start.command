#!/bin/bash
# Mac: double-click to start Trainer Hub. (First time: right-click > Open, then Open.)
cd "$(dirname "$0")/app"
if ! command -v node >/dev/null 2>&1; then
  echo "Trainer Hub needs Node.js. Opening the download page: install the LTS version, then run this again."
  open "https://nodejs.org/en/download"
  read -p "Press Enter to close."
  exit 1
fi
echo "Starting Trainer Hub... keep this window open while you use it."
node server.js
