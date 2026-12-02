#!/bin/bash
# Run the feeder every FEED_EVERY seconds (default 4h). Start with:
#   nohup ./loop.sh >> feeder.log 2>&1 &
cd "$(dirname "$0")"
EVERY=${FEED_EVERY:-14400}
while true; do
  python3 feed.py || echo "$(date '+%F %T') feed failed"
  sleep "$EVERY"
done
