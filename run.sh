#!/usr/bin/env bash
# Run Telegram Cloud Storage
set -euo pipefail

cd "$(dirname "$0")"

VENV="./venv"
if [ ! -d "$VENV" ]; then
  echo "Creating virtual environment..."
  python3 -m venv "$VENV"
fi

echo "Installing dependencies..."
"$VENV/bin/pip" install -r requirements.txt

# Keep upload temp files on disk (home has 937G free) rather than the /tmp
# tmpfs, which can fill up in some environments.
export TMPDIR="$PWD/.tmp"
mkdir -p "$TMPDIR"

echo "Starting server on http://localhost:5000"
export FLASK_DEBUG="${FLASK_DEBUG:-true}"
export PORT="${PORT:-5000}"
"$VENV/bin/python" server.py
