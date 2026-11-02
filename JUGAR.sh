#!/usr/bin/env bash
# JUGAR.sh — servix el joc en el teu ordinador i l'obri al navegador.
#
# Per què fa falta un servidor: el joc està fet amb mòduls de JavaScript i el
# navegador, si l'obris amb doble clic (una adreça que comença per «file://»),
# es nega a carregar-los per seguretat. Veuries una pàgina en blanc o un error
# de «CORS». No està trencat: cal servir-lo per http, encara que siga local.
#
#   ./JUGAR.sh            → porta 8123
#   ./JUGAR.sh 9000       → una altra porta, si la 8123 la tens ocupada
#
# Per a parar-lo: Ctrl+C en esta finestra.
set -u
cd "$(dirname "$0")" || exit 1
PORTA="${1:-8123}"
PAGINA="http://127.0.0.1:${PORTA}/joc/index.html"

echo
echo "  QUE VE EL BUTONI!"
echo "  La Nit de Tots Sants al cau de la Iaia"
echo "  ---------------------------------------"
echo

if [ ! -f joc/index.html ]; then
  echo "  [X] No trobe joc/index.html."
  echo "      Descomprimix TOT el zip i torna a obrir JUGAR.sh des de la carpeta"
  echo "      on estan LLEGIR-ME.txt i joc/."
  exit 1
fi

obri_navegador() {
  for o in xdg-open open sensible-browser firefox google-chrome chromium; do
    if command -v "$o" >/dev/null 2>&1; then
      ("$o" "$PAGINA" >/dev/null 2>&1 &) ; return 0
    fi
  done
  return 1
}

if python3 -c 'import http.server' >/dev/null 2>&1; then
  echo "  Servint el joc amb Python a la porta ${PORTA}…"
  echo "  (Deixa esta finestra oberta. Ctrl+C per a acabar.)"
  echo "  ${PAGINA}"
  echo
  obri_navegador || echo "  Obri tu el navegador en: ${PAGINA}"
  exec python3 -m http.server "$PORTA" --bind 127.0.0.1
fi

if command -v node >/dev/null 2>&1; then
  echo "  Servint el joc amb Node.js a la porta ${PORTA}…"
  echo "  (Deixa esta finestra oberta. Ctrl+C per a acabar.)"
  echo "  ${PAGINA}"
  echo
  obri_navegador || echo "  Obri tu el navegador en: ${PAGINA}"
  exec node servidor.mjs "$PORTA"
fi

echo "  [X] No he trobat ni Python ni Node.js."
echo "      Instal·la Python (python.org) o Node.js (nodejs.org), o puja el joc a un"
echo "      allotjament estàtic (ho explica LLEGIR-ME.txt)."
exit 1
