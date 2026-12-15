# Guia curta d'integració d'art v1.0 (`joc/recursos_v1/`)

Quan es fusionen les 3 branques (`opencode/*`, `astra/grafics-3d`, `antigravity/morella-i-pwa`), aquests 2 retocs de 5 línies activen les noves làmines sense conflictes previs:

1. **Mapa de La Terreta (`joc/src/contingut/ui/mapa_terreta.css`):**
   - Integrat a `.fets-mapa-planol` el fons pintat `url("../../../recursos_v1/pantalles/pant_mapa_terreta.webp") center/cover no-repeat` amb degradat de llegibilitat sota l'SVG del mapa.
2. **Làmines d'intro per poble (`joc/src/motor/intro_nivell.js`):**
   - Ja estan disponibles les 4 làmines 1280×720: `recursos_v1/intro/intro_morella.webp`, `intro_peniscola.webp`, `intro_castello.webp` i `intro_vilareal.webp` (per si `astra/grafics-3d` les vol usar com a fons opcional).
3. **Retrats de `papa_luna`, `tombatossals` i `pasqualet`:**
   - Cablejats a `joc/src/contingut/ui/targeta_presentacio.js` (`RETRATS_V1`), com a reserva a `joc/src/contingut/ui/bestiari.js` i inclosos al `precache.js` (8/8 recursos en `joc/recursos_v1/`).
