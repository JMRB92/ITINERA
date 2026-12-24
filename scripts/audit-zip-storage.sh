#!/usr/bin/env bash
set -euo pipefail

ZIP="ITINERA-Alfa20-Firebase-revision2.zip"
WORK="${RUNNER_TEMP:-/tmp}/itineria-storage-audit"
test -s "$ZIP"
unzip -tq "$ZIP"
rm -rf "$WORK"
mkdir -p "$WORK"
unzip -q "$ZIP" -d "$WORK"
APP_DIR="$WORK/ITINERA-alfa20"
if [[ -f "$APP_DIR/package.json" ]]; then
  echo "RUNNING ITINERA PACKAGE TESTS"
  (cd "$APP_DIR" && npm test)
else
  echo "ITINERA package.json not found at expected root; package tests deferred"
fi

echo "ARCHIVE: $ZIP"
echo "FILES: $(find "$WORK" -type f | wc -l | tr -d ' ')"
echo "SOURCE FILES: $(find "$WORK" -type f \( -name '*.js' -o -name '*.mjs' -o -name '*.ts' -o -name '*.html' \) | wc -l | tr -d ' ')"

python3 - "$WORK" <<'PY'
import pathlib, re, sys
root = pathlib.Path(sys.argv[1])
patterns = [
    ("indexedDB.deleteDatabase", re.compile(r"indexedDB\s*\.\s*deleteDatabase")),
    ("localStorage.clear", re.compile(r"localStorage\s*\.\s*clear\s*\(")),
    ("sessionStorage.clear", re.compile(r"sessionStorage\s*\.\s*clear\s*\(")),
    ("caches.delete", re.compile(r"caches\s*\.\s*delete\s*\(")),
    ("objectStore.clear/delete", re.compile(r"objectStore\s*\([^)]*\)\s*\.\s*(?:clear|delete)\s*\(")),
    ("BroadcastChannel", re.compile(r"BroadcastChannel")),
    ("SharedWorker", re.compile(r"SharedWorker")),
    ("serviceWorker.register", re.compile(r"serviceWorker\s*\.\s*register\s*\(")),
    ("indexedDB.open", re.compile(r"indexedDB\s*\.\s*open\s*\(")),
    ("localStorage access", re.compile(r"localStorage\s*\.\s*(?:getItem|setItem|removeItem)")),
    ("sessionStorage access", re.compile(r"sessionStorage\s*\.\s*(?:getItem|setItem|removeItem)")),
    ("Firebase initialization", re.compile(r"(?:initializeApp|initializeAuth|firebase\.initializeApp)")),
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

print("IDENTITIES")
for path in root.rglob("*"):
    if not path.is_file() or path.suffix.lower() not in {".js", ".mjs", ".ts", ".html"}:
        continue
    try:
        content = path.read_text(encoding="utf-8", errors="ignore")
    except OSError:
        continue
    rel = path.relative_to(root)
    if path.name == "sw.js":
        cache = re.search(r"(?:const\s+)?CACHE\s*=\s*['\"]([^'\"]+)", content)
        prefixes = sorted(set(re.findall(r"startsWith\(['\"]([^'\"]+)", content)))
        print(f"service-worker {rel}: cache={cache.group(1) if cache else 'not detected'}; deletion-prefixes={prefixes}")
    if path.name == "pwa.js":
        registrations = re.findall(r"serviceWorker\s*\.\s*register\s*\(([^)]*)", content)
        print(f"service-worker-registration {rel}: {registrations}")
    if path.name == "firebase-client.js":
        project = re.search(r"projectId\s*:\s*['\"]([^'\"]+)", content)
        auth = re.search(r"authDomain\s*:\s*['\"]([^'\"]+)", content)
        print(f"firebase {rel}: projectId={project.group(1) if project else 'not detected'}; authDomain={auth.group(1) if auth else 'not detected'}")
    if path.name in {"notice-panel.js", "learning-panel.js", "firebase-client.js"}:
        for n, line in enumerate(content.splitlines()[:20], 1):
            if path.name == "firebase-client.js":
                line = re.sub(r"apiKey\s*[:=]\s*['\"][^'\"]+['\"]", "apiKey: '[redacted]'", line)
            print(f"source-detail {rel}:{n}: {line[:600]}")
    for n, line in enumerate(content.splitlines(), 1):
        for method, argument in re.findall(r"localStorage\s*\.\s*(getItem|setItem|removeItem)\s*\(\s*([^,)]+)", line):
            print(f"localStorage-key {rel}:{n}: {method}({argument.strip()})")


print("STORAGE CODE")
for path in root.rglob("*"):
    if not path.is_file() or path.suffix.lower() not in {".js", ".mjs", ".ts", ".html"}:
        continue
    try:
        lines = path.read_text(encoding="utf-8", errors="ignore").splitlines()
    except OSError:
        continue
    rel = path.relative_to(root)
    for n, line in enumerate(lines, 1):
        if "localStorage." in line:
            print(f"localStorage-code {rel}:{n}: {line[:600]}")
        if "firebase" in str(rel).lower() and re.search(r"projectId|authDomain|FIREBASE_CONFIG|initializeApp|apiKey", line):
            safe = re.sub(r"(apiKey\s*[:=]\s*)['\"][^'\"]+['\"]", r"\1'[redacted]'", line)
            print(f"firebase-code {rel}:{n}: {safe[:600]}")


print("SW DETAILS")
for sw_path in root.rglob("sw.js"):
    rel = sw_path.relative_to(root)
    for n, line in enumerate(sw_path.read_text(encoding="utf-8", errors="ignore").splitlines(), 1):
        if n <= 20:
            print(f"sw-detail {rel}:{n}: {line[:600]}")
print("FIREBASE PROJECT IDS")
for path in root.rglob("*"):
    if not path.is_file() or path.suffix.lower() not in {".js", ".mjs", ".ts"}:
        continue
    for n, line in enumerate(path.read_text(encoding="utf-8", errors="ignore").splitlines(), 1):
        if "projectId" in line or "authDomain" in line:
            print(f"firebase-project {path.relative_to(root)}:{n}: {line[:300]}")

PY
