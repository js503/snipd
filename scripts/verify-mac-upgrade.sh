#!/bin/bash
# Compare two certificate-signed local builds before replacing an installed copy.
set -euo pipefail
if [[ $# != 2 ]]; then
  echo "Usage: $0 previous.app next.app" >&2
  exit 2
fi
for bundle in "$1" "$2"; do
  codesign --verify --deep --strict -R='identifier "app.stillshot.desktop" and anchor apple generic' "$bundle"
done
requirement() {
  codesign -d -r- "$1" 2>&1 | sed -n 's/^designated => //p'
}
previous=$(requirement "$1")
next=$(requirement "$2")
[[ -n "$previous" && -n "$next" ]]
codesign --verify -R="$previous" "$2"
codesign --verify -R="$next" "$1"
echo "Both snipd builds satisfy each other's signing requirements."
