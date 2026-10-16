#!/bin/sh
# Joins src/ parts into index.html (and dist/embed.html with --embed).
set -eu
cd "$(dirname "$0")"
OUT=index.html
TMP="$OUT.tmp"
{
  cat src/head.html
  # all numbered JS parts in C-locale sort order (temporary stubs from test/stubs fill in parts that
  # do not exist yet, so the game can be built and tested while a part is being written)
  LIST=""
  for f in src/*.js; do case " ${AW_SKIP:-} " in *" $(basename "$f") "*) continue;; esac; LIST="$LIST $f"; done
  if [ -d test/stubs ]; then for s in test/stubs/*.js; do [ -e "$s" ] || continue; case " $LIST " in *"src/$(basename "$s") "*) ;; *) LIST="$LIST $s";; esac; done; fi
  for f in $(for f in $LIST; do printf '%s %s\n' "$(basename "$f")" "$f"; done | LC_ALL=C sort | cut -d' ' -f2); do
    printf '\n// ===== %s =====\n' "$(basename "$f")"
    cat "$f"
  done
  cat src/tail.html
} > "$TMP"
mv "$TMP" "$OUT"
printf 'built %s (%s bytes)\n' "$OUT" "$(wc -c < "$OUT" | tr -d ' ')"

if [ "${1:-}" = "--embed" ]; then
  mkdir -p dist
  # Strip only the wrapper lines and the single CSP meta line (the one that STARTS with it).
  grep -v -E '^<!doctype html>|^<html|^</html>|^<head>|^</head>|^<body>|^</body>|^<meta http-equiv="Content-Security-Policy"' "$OUT" > dist/embed.html
  printf 'built dist/embed.html (%s bytes)\n' "$(wc -c < dist/embed.html | tr -d ' ')"
fi
