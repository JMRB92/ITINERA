#!/usr/bin/env bash
set -euo pipefail

ZIP="ITINERA-Alfa20-Firebase-revision2.zip"
WORK="${RUNNER_TEMP:-/tmp}/itineria-storage-audit"
test -s "$ZIP"
unzip -tq "$ZIP"
rm -rf "$WORK"
mkdir -p "$WORK"
unzip -q "$ZIP" -d "$WORK"

echo "ARCHIVE: $ZIP"
echo "FILES: $(find "$WORK" -type f | wc -l | tr -d ' ')"
echo "SOURCE FILES: $(find "$WORK" -type f \\( -name '*.js' -o -name '*.mjs' -o -name '*.ts' -o -name '*.html' \\) | wc -l | tr -d ' ')"

python3 - "$WORK" <<'PY'
import pathlib, re, sys
root = pathlib.Path(sys.argv[1])
patterns = [
    ("indexedDB.deleteDatabase", re.compile(r"indexedDB\\s*\\.\\s*deleteDatabase")),
    ("localStorage.clear", re.compile(r"localStorage\\s*\\.\\s*clear\\s*\\(")),
    ("sessionStorage.clear", re.compile(r"sessionStorage\\s*\\.\\s*clear\\s*\\(")),
    ("caches.delete", re.compile(r"caches\\s*\\.\\s*delete\\s*\\(")),
    ("objectStore.clear/delete", re.compile(r"objectStore\\s*\\([^)]*\\)\\s*\\.\\s*(?:clear|delete)\\s*\\(")),
    ("BroadcastChannel", re.compile(r"BroadcastChannel")),
    ("SharedWorker", re.compile(r"SharedWorker")),
    ("serviceWorker.register", re.compile(r"serviceWorker\\s*\\.\\s*register\\s*\\(")),
    ("indexedDB.open", re.compile(r"indexedDB\\s*\\.\\s*open\\s*\\(")),
    ("localStorage access", re.compile(r"localStorage\\s*\\.\\s*(?:getItem|setItem|removeItem)")),
    ("sessionStorage access", re.compile(r"sessionStorage\\s*\\.\\s*(?:getItem|setItem|removeItem)")),
    ("Firebase initialization", re.compile(r"(?:initializeApp|initializeAuth|firebase\\.initializeApp)")),
]
counts = {name: 0 for name, _ in patterns}
for path in root.rglob("*"):
    if not path.is_file() or path.suffix.lower() not in {".js", ".mjs", ".ts", ".html"}:
        continue
    try:
        lines = path.read_text(encoding="utf-8", errors="ignore").splitlines()
    except OSError:
        continue
    rel = path.relative_to(root)
    for n, line in enumerate(lines, 1):
        for name, pattern in patterns:
            if pattern.search(line):
                counts[name] += 1
                print(f"{rel}:{n}: {name}")
print("SUMMARY")
for name, count in counts.items():
    print(f"{name}: {count}")
PY
