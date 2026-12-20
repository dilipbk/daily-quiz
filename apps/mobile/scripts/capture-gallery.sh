#!/usr/bin/env bash
# Photographs every gallery page in each theme at the default and the largest text size.
#   scripts/capture-gallery.sh <android|ios> <device> <out-dir>
# The device runs a development build with the gallery page open once already (so Metro is known).
# Each row is name:states:states per shot at the default size:at the largest size.
# gallery.test.tsx fails when a row's state count no longer matches its entry.
set -euo pipefail

platform=$1 device=$2 out=$3
pages="button:34:7:2 skeleton:7:2:1 empty-state:3:1:1 error-state:3:1:1 toast:8:3:1 offline-banner:3:3:2 parts:17:9:4 question-view:3:3:1 code:2:2:1 answer-button:11:6:3 explanation-panel:4:2:1 verdict:3:3:3 daily-card:7:2:1 result-summary:2:1:1 streak-flame:3:3:3 status-tag:2:2:2 blocks:7:3:1 picture:3:3:1 answer-picture:5:3:1 read-more:2:2:1 ordering-row:11:6:3 answer-field:4:4:2 key-hint:2:2:2 timer-ring:4:4:2 timer-bar:3:3:3 progress-segments:3:3:3 avatar:3:3:3 module-card:3:3:2 goal-ring:3:3:3 app-header:11:4:2 tab-bar:6:6:3"
themes="light dark hcLight hcDark"
mkdir -p "$out"

text_size() { # default | largest
  if [ "$platform" = android ]; then
    adb -s "$device" shell settings put system font_scale "$([ "$1" = largest ] && echo 2.0 || echo 1.0)"
  else
    xcrun simctl ui "$device" content_size \
      "$([ "$1" = largest ] && echo accessibility-extra-extra-extra-large || echo large)"
  fi
}
open_url() {
  if [ "$platform" = android ]; then
    adb -s "$device" shell am start -W -a android.intent.action.VIEW -d "'$1'" >/dev/null
  else
    xcrun simctl openurl "$device" "$1"
  fi
}
shot() {
  if [ "$platform" = android ]; then
    adb -s "$device" exec-out screencap -p >"$1"
  else
    xcrun simctl io "$device" screenshot "$1" >/dev/null 2>&1
  fi
}
trap 'text_size default' EXIT

for size in default largest; do
  text_size "$size"
  sleep 3
  for page in $pages; do
    IFS=: read -r name states per_default per_largest <<<"$page"
    per=$([ "$size" = largest ] && echo "$per_largest" || echo "$per_default")
    for theme in $themes; do
      for ((from = 0; from < states; from += per)); do
        open_url "dailyquiz://dev/gallery/$name?theme=$theme&from=$from&count=$per"
        sleep 2
        shot "$out/$platform-$name-$size-$theme-$(printf %02d "$from").png"
      done
    done
  done
done
