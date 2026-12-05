#!/usr/bin/env bash
# Lint del prototipo: falla con cualquier error o aviso (openpencil lint sale
# siempre con 0, así que se mira su JSON). Uso: make diseno-lint
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
mkdir -p "$ROOT/design/.build"
OUT="$ROOT/design/.build/lint.json"
FALLO=0
openpencil lint "$ROOT/design/ui.fig" --json > "$OUT"
python3 - "$OUT" <<'PY' || FALLO=1
import json, sys
d = json.load(open(sys.argv[1]))
for m in d.get("messages", []):
    if m.get("severity") in ("error", "warning"):
        print(f'{m["severity"]}: {m.get("ruleId")}: {m.get("message")} · {" > ".join(m.get("nodePath") or [])}')
e, w = d.get("errorCount", 0), d.get("warningCount", 0)
print(f"{e} errores, {w} avisos")
sys.exit(1 if e or w else 0)
PY

# La estructura: pantallas como instancias de ventanas base, con su hueco cambiado.
openpencil eval "$ROOT/design/ui.fig" --stdin --json < "$ROOT/design/build/estructura.js" \
  > "$ROOT/design/.build/estructura.json"
python3 - "$ROOT/design/.build/estructura.json" <<'PY'
import json, sys
raw = open(sys.argv[1]).read().strip()
problemas = json.loads(raw[raw.index("["):]) if "[" in raw else ["no se ha podido comprobar la estructura: " + raw]
for p in problemas:
    print("estructura:", p)
print(f"{len(problemas)} problemas de estructura")
sys.exit(1 if problemas else 0)
PY
[ "$FALLO" = 0 ] || exit 1
