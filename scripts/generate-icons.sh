#!/usr/bin/env bash
# Rebuilds every PNG and ICO app icon from public/favicon.svg.
# Needs rsvg-convert (librsvg) and ImageMagick. Run it from the repository root.
set -euo pipefail

logo=public/favicon.svg
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

# Full-bleed background, because iOS and Android cut their own corners
sed 's/ rx="7"/ /' "$logo" > "$tmp/square.svg"

# The same with the artwork at 80%, inside the maskable safe zone (a circle 80% as wide as the icon)
sed 's|<path |<path transform="translate(3.2 3.2) scale(.8)" |' "$tmp/square.svg" > "$tmp/maskable.svg"

for size in 192 512; do
  rsvg-convert -w $size -h $size "$logo" -o "public/icons/icon-$size.png"
  rsvg-convert -w $size -h $size "$tmp/maskable.svg" -o "public/icons/icon-maskable-$size.png"
done

# No alpha channel: iOS would show transparent pixels as black
rsvg-convert -w 180 -h 180 "$tmp/square.svg" -o "$tmp/apple.png"
convert "$tmp/apple.png" -alpha off "PNG24:public/apple-touch-icon.png"

for size in 16 32 48; do
  rsvg-convert -w $size -h $size "$logo" -o "$tmp/$size.png"
done
convert "$tmp/16.png" "$tmp/32.png" "$tmp/48.png" public/favicon.ico
