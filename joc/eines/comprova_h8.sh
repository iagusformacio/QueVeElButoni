#!/usr/bin/env bash
# comprova_h8.sh — diu, en 10 segons, si una carpeta `joc/` està com ha d'estar per a h8.
# CAIXA · 02/11/2026 16:45 · LIG SOLS: no toca ni un fitxer.
#
#   bash comprova_h8.sh /ruta/a/joc
#
# Comprova quatre coses que cap bateria de proves detecta per si sola:
#   1 · que les peces de la cadena de CAIXA i de CAIXA2 hi són, amb el md5 esperat;
#   2 · que cap import relatiu del projecte apunta a un fitxer que no existix;
#   3 · que `dades/nivells/index.json` no declara nivells sense fitxer;
#   4 · que les làmines dels finals hi són.
# Ix amb 0 si tot està bé, 1 si hi ha alguna cosa roja.

set -u
JOC="${1:-}"
if [ -z "$JOC" ] || [ ! -d "$JOC" ]; then
  echo "ús: bash comprova_h8.sh <carpeta joc/>" >&2
  exit 2
fi
JOC="$(cd "$JOC" && pwd)"
ROIG=0
roig() { echo "  ROIG · $*"; ROIG=1; }
verd() { echo "  verd · $*"; }

echo "══ 1 · les peces, amb el md5 esperat ══"
while read -r md5 ruta; do
  fitxer="$JOC/$ruta"
  if [ ! -f "$fitxer" ]; then roig "falta $ruta"
  else
    real=$(md5sum "$fitxer" | cut -d' ' -f1)
    if [ "$real" = "$md5" ]; then verd "$ruta"
    else roig "$ruta · md5 $real (s'esperava $md5)"; fi
  fi
done <<'TAULA'
1122c2eb4fffab8de9f2e39d26f14ed5  src/jugabilitat/tutorial/pantalla.js
68ee586aa148ab125a5ba8b599b70353  src/jugabilitat/tombatossals.js
3415071241e553298d7673d75a68b21a  src/art/criatures/tombatossals.js
7a0c89b84e439db078b1cd840cae6f8b  src/art/criatures/pasqualet.js
b1a7d0a7c0ecb4b06a6fc2c6c2e7f4dd  src/art/vinyetes_intro.js
2b9baac673b67862a3a99f2f45b718ed  proves/gegants_r30v2.prova.mjs
d9429e58aca608826d3b77d8aaba5303  proves/m05l_bellesa_escena.prova.mjs
e238c712ceac7bcb7378db2ae0dd750e  proves/m05q_ajuda_tactil.prova.mjs
TAULA

echo "══ 2 · imports relatius trencats ══"
node - "$JOC" <<'NODE'
const { readdirSync, readFileSync, statSync, existsSync } = require('fs');
const { join, dirname, normalize } = require('path');
const arrel = process.argv[2];
let n = 0; const dolents = [];
function recorre(d) {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (f === 'node_modules' || f === '.git' || f === 'vendor') continue;
    const st = statSync(p);
    if (st.isDirectory()) { recorre(p); continue; }
    if (!/\.(js|mjs)$/.test(f)) continue;
    let s = readFileSync(p, 'utf8');
    // fora els comentaris: dins dels comentaris hi ha exemples (`from './src/...'`)
    // que no són imports de veritat.
    s = s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\\])\/\/[^\n]*/g, '$1');
    for (const m of s.matchAll(/(?:from|import)\s*\(?\s*'(\.[^']*)'/g)) {
      const esp = m[1];
      // els ganxos de node es registren per ruta, no s'importen
      if (esp.endsWith('.mjs') && esp.includes('_resol_')) continue;
      const r = normalize(join(dirname(p), esp));
      const ok = existsSync(r) || existsSync(r + '.js') || existsSync(r + '.mjs') || existsSync(join(r, 'index.js'));
      n++;
      if (!ok) dolents.push(`${p.slice(arrel.length + 1)} → ${esp}`);
    }
  }
}
recorre(arrel);
console.log(`  ${n} imports relatius mirats`);
for (const d of dolents) console.log(`  ROIG · import trencat: ${d}`);
if (!dolents.length) console.log('  verd · cap import trencat');
process.exit(dolents.length ? 1 : 0);
NODE
[ $? -ne 0 ] && ROIG=1

echo "══ 3 · nivells de l'índex sense fitxer de dades ══"
python3 - "$JOC" <<'PY'
import json, os, sys
joc = sys.argv[1]
p = os.path.join(joc, 'dades', 'nivells', 'index.json')
try:
    d = json.load(open(p, encoding='utf-8'))
except Exception as e:
    print(f"  ROIG · no puc llegir dades/nivells/index.json: {e}"); sys.exit(1)
falten = []
for n in d.get('nivells', []):
    f = os.path.join(joc, 'dades', n['fitxer'])
    if not os.path.isfile(f):
        falten.append(f"{n['id']} → dades/{n['fitxer']}")
print(f"  {len(d.get('nivells', []))} nivells declarats")
for x in falten:
    print(f"  ROIG · sense dades: {x}  (B16, no és de CAIXA)")
if not falten:
    print('  verd · tots els nivells tenen fitxer')
sys.exit(1 if falten else 0)
PY
[ $? -ne 0 ] && ROIG=1

echo "══ 4 · làmines dels finals ══"
for l in pant_castello pant_vilareal pant_peniscola pant_sexenni tex_rajola_r11; do
  trobat=$(find "$JOC/recursos" -name "$l.png" -print -quit 2>/dev/null)
  if [ -n "$trobat" ]; then verd "$l.png"; else roig "falta la làmina $l.png"; fi
done

echo
if [ "$ROIG" -eq 0 ]; then echo "RESULTAT: tot verd."; else echo "RESULTAT: hi ha coses roges (mira dalt)."; fi
exit "$ROIG"
