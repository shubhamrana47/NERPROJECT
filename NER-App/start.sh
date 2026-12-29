#!/bin/bash
# Starts the Node.js NER API.
set -e

PORT="${PORT:-5000}"
export PORT
echo "Starting NER Node.js API on port $PORT..."
cd /app/backend
exec node src/server.js
