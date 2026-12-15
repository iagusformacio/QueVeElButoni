# Guia curta d'integració d'art v1.0 (`joc/recursos_v1/`)

Quan es fusionen les 3 branques (`opencode/*`, `astra/grafics-3d`, `antigravity/morella-i-pwa`), aquests 2 retocs de 5 línies activen les noves làmines sense conflictes previs:

1. **Mapa de La Terreta (`joc/src/contingut/ui/mapa_terreta.css`):**
   - Afegeix a `.fets-mapa-planol` el fons pintat `url("../../../recursos_v1/pantalles/pant_mapa_terreta.webp") center/cover no-repeat` com a base sota l'SVG/overlay del mapa.
2. **Làmines d'intro per poble (`joc/src/motor/intro_nivell.js`):**
   - Mapeja `morella` → `recursos_v1/intro/intro_morella.webp`, `peniscola` → `recursos_v1/intro/intro_peniscola.webp`, `castello` → `recursos_v1/intro/intro_castello.webp` i `vilareal` → `recursos/pantalles/pant_vilareal.webp` (o genera `intro_vilareal.webp` quan es restablisca la quota d'imatges).
3. **Retrats de `papa_luna`, `tombatossals` i `pasqualet`:**
   - Ja queden cablejats directament a `joc/src/contingut/ui/targeta_presentacio.js` (`RETRATS_V1`) i inclosos al `precache.js`.
