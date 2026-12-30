#!/bin/sh
# Every scenario in its own process, side by side: sh sim/all.sh [seasons]
cd "$(dirname "$0")/.." || exit 1
D=$(mktemp -d)
for s in bots jaguare-keen jaguare-payer jaguare-normal jaguare-casual kitsune-normal montclair-normal montclair-casual kestrel-normal kestrel-casual kestrel-keen; do
  node_modules/.bin/tsx sim/season.ts "${1:-24}" "$s" > "$D/$s" 2>&1 &
done
wait
for s in bots jaguare-keen jaguare-payer jaguare-normal jaguare-casual kitsune-normal montclair-normal montclair-casual kestrel-normal kestrel-casual kestrel-keen; do cat "$D/$s"; done
rm -r "$D"
