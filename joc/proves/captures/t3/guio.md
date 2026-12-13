# T3 · Guió de primera partida

Captures fetes amb el joc real i un perfil nou (magatzem local esborrat abans d’entrar). La primera pantalla del nivell és Morella, oberta des del mapa; en mòbil s’ha provat a 390 × 844 CSS px, DPR 2 i entrada tàctil.

1. **Menú** — «Tria un poble» porta a la campanya: [01-menu-escriptori.png](01-menu-escriptori.png).
2. **Mapa** — Morella és el primer poble obert i cada poble conserva la seua posició pròpia: [02-mapa-escriptori.png](02-mapa-escriptori.png).
3. **Primer nivell, mòbil** — Morella s’obri des del mapa; es veuen la salutació de la Iaia, l’onada següent i els controls tàctils: [03-primer-nivell-mobil.png](03-primer-nivell-mobil.png). En mòbil vertical, el pas del tutorial s’amaga només mentre la Iaia parla i reapareix després, per a no obligar a llegir dos textos alhora.

## Què explica la Iaia i quan

- En crear el Sac: caramels i recursos; en completar Cau + Forn: com preparar les primeres sales.
- En arribar el primer invasor: Valentia i fugida amable; en el primer BU: que baixa Valentia, no vida.
- En començar la primera onada: què mirar i com preparar-se.
- Cada pas es marca en un `flag` de partida: repetir l’acció no torna a encolar la mateixa explicació.

Les proves `t3_tutorial_iaia.prova.mjs` cobreixen aquests esdeveniments i la no-repetició. La passada real de mòbil també va descobrir dos solapaments: els botons del tutorial amb la bafarada de la Iaia, i la Iaia amb el minimapa/la targeta d’onades. `arranjament.css` ara reserva una columna estreta, baixa i redimensiona el retrat, i amaga el rètol redundant mentre el tutorial ocupa la pantalla. A 390 × 844, el retrat queda a x=140..192, separat del minimapa (que acaba a x=133) i del panell d’onada (que comença a x=200). La prova `b11_mapa_terreta.prova.mjs` comprova que els nivells de `nivells/index.json` usen les coordenades de campanya en lloc d’apilar-se al centre.
