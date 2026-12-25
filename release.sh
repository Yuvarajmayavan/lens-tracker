#!/bin/sh
# Run this before every push. It gives the app a new version, so phones that have it installed update themselves.
set -e
cd "$(dirname "$0")"
set_version() {
  sed -i "s/^const VERSION = '[^']*'/const VERSION = '$1'/" sw.js
  sed -i "s/<meta name=\"app-version\" content=\"[^\"]*\">/<meta name=\"app-version\" content=\"$1\">/" index.html
}
set_version dev
# Every file the app uses must be in the saved list of sw.js, and every file in that list must exist
for f in index.html $(git ls-files -co --exclude-standard | grep -E '\.(js|css|wasm|woff2|svg|png|webmanifest)$' | grep -v '^sw\.js$'); do
  [ "$f" = index.html ] || grep -q "'$f'" sw.js || { echo "Not in the list of sw.js: $f"; exit 1; }
done
for f in $(sed -n '/^const FILES/,/^];/p' sw.js | grep -o "'[^']*'" | tr -d "'" | grep -v '^\./$'); do
  [ -f "$f" ] || { echo "In the list of sw.js, but missing: $f"; exit 1; }
done
V="$(date +%Y.%m.%d)-$(git ls-files -co --exclude-standard | grep -v -E '\.(md|sh|txt)$' | sort | while read -r f; do [ -f "$f" ] && cat "$f"; done | sha256sum | cut -c1-6)"
set_version "$V"
echo "Version $V"
