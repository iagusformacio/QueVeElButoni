# T1 · playtest: estat parcial

## Diagnòstic d'entrada

Executat amb Chromium headless, SwiftShader i `?debug&qualitat=baixa&jugar&repetir=1`, amb service worker desactivat. S'han obert Micalet, Morella, Peníscola, Castelló i Vila-real a 1880×864, 1280×720 i 412×915: les 15 entrades arriben a la fase de joc i no han registrat errors JS, errors de consola, respostes HTTP 4xx/5xx ni peticions fallides **durant l'entrada i captura**. El render s'atura abans de cada captura per evitar saturar SwiftShader; això no és una prova de rendiment ni de partida completa.

S'han corregit i tornat a mesurar els solapaments observats a Castelló 1280×720 (barra d'objectiu contra avisos d'onada i recerca) i a Morella 412×915 (tutorial contra bafarada, i botó d'ajuda duplicat contra minimapa). La prova de navegador comprova específicament eixes parelles, no tots els elements possibles.

A Morella 412×915 encara s'ha observat una alerta temporal sota la bafarada; cal resoldre la disposició de les alertes i comprovar les altres mides i estats. No s'ha verificat exhaustivament cap solapament fora de les parelles indicades.

El primer intent de captures va esgotar el temps de captura a Castelló amb el render actiu; després d'aturar-lo abans de capturar s'han completat les 15. La diferència és pròpia del procediment de captura, no prova que el joc rendisca bé.

## T5 · comprovació visual complementària

Amb Chromium a 1280×720 s'han mostrat directament, a través del servei d'UI de depuració, les pantalles de victòria de Castelló i Vila-real: es carreguen respectivament `pant_castello` i `pant_vilareal`, amb els textos del nivell i sense errors JS o HTTP observats. No és una victòria jugada. Des del menú s'ha premut «Crèdits» i s'han vist la cançó, els agraïments i l'avís de drets pendents de documentar.

## Simulació assistida de les onades

Amb `t1_simulacio_browser.mjs` s'ha accelerat el bucle real per depuració, s'han construït quatre caselles de cau pel servei i s'han tancat les targetes inicials pel servei. No s'han forçat les onades ni els resultats. Amb llavor 7 i límit de 800 segons simulats:

- Micalet: tres onades i derrota; Morella i Peníscola: tres onades i victòria. No s'hi han observat errors JS/HTTP en estes execucions.
- Castelló: les tres onades han començat, però no s'ha arribat al final abans del límit. Esta estratègia automàtica no completa necessàriament els objectius B16; no demostra un error del nivell.
- Vila-real: la prova no ha pogut arribar a la simulació: la targeta de presentació interfereix amb la interacció inicial del tutorial i el guió ha esgotat el temps. Queda per investigar; no és una prova de victòria ni derrota.

El salt de temps i els serveis de depuració no equivalen a una partida real ni permeten concloure que els controls o tots dos finals funcionen.

## Pendent abans de tancar #17

- Construir i jugar les onades fins a victòria i derrota en cadascun dels cinc nivells, sense forçar el resultat.
- Revisar les captures i tots els textos tapats, corregir els solapaments i repetir la prova.
- Adjuntar les captures a la PR i verificar la CI. No es pot afirmar que hi haja zero errors durant la partida completa.

Per reproduir l'entrada: `node servidor.mjs` i, en un altre terminal, `node joc/proves/t1_entrada_browser.mjs`. Les dependències i els paràmetres estan indicats a la capçalera del guió. Els resultats i les captures van per defecte a `tmp/t1-entrada/`, fora del control de versions.
