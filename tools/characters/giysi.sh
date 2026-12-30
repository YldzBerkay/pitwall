#!/bin/sh
# Sews a garment from its rule: ./giysi.sh CUT BODY [from which step: taban ek kalip giy]     e.g. ./giysi.sh tulum erkek
cd "$(dirname "$0")" && D="${HAVA:=/tmp}/kumas" && export HAVA OMP_NUM_THREADS=2 OPENBLAS_NUM_THREADS=2 && mkdir -p "$D" && S="${3:-taban}"
B="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}"
case $S in taban) python3 scripts/giysi.py taban "$1" "$2" "$D" | tail -1 || exit 1;; esac
case $S in taban|ek) python3 scripts/giysi.py ek "$1" "$2" "$D" || exit 1;; esac
case $S in taban|ek|kalip) "$B" -b -P scripts/kalip.py -- "$1" "$2" "$D" > "$D/$1_$2.log" 2>&1; grep "^KALIP\|^PISTI\|Error" "$D/$1_$2.log";; esac
python3 scripts/giysi.py giy "$1" "$2" "$D" | grep -v KOL
