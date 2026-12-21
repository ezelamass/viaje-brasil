# Regenera src/data/dicionario.json desde WikDict (Wiktionary, CC BY-SA 3.0).
#   curl -O https://download.wikdict.com/dictionaries/sqlite/2/es-pt.sqlite3
#   curl -O https://download.wikdict.com/dictionaries/sqlite/2/pt-es.sqlite3
#   python3 scripts/dicionario.py
import json, sqlite3

out = {}
for f, k in [("es-pt.sqlite3", "es"), ("pt-es.sqlite3", "pt")]:
    c = sqlite3.connect(f)
    rows = c.execute("select written_rep, trans_list, max_score from simple_translation").fetchall()
    rows = [(w, t, int(s or 0)) for w, t, s in rows if w and t and len(w) < 40]
    rows.sort(key=lambda r: -r[2])  # las más usadas primero
    out[k] = [[w, t.replace(" | ", ", ")] for w, t, s in rows]
open("src/data/dicionario.json", "w").write(json.dumps(out, ensure_ascii=False, separators=(",", ":")))
