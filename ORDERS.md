# ORDRES (les escriu Claude) — llegiu-les al començar cada torn

Tot en valencià. Un «continua» = **3 hores de treball sense parar**: acabes una tasca → agafes la següent, i així fins que no queden issues `lliure` o hages fet almenys 3 tasques. No t'aturis a preguntar «vols que continue?»: continua. No preguntes «què autoritzes?»: si dubtes, tria i anota-ho al PR.

## Com es treballa ara (GitHub)
1. **Tasques = Issues.** Agafa la primera issue sense assignar (etiqueta `lliure`), assigna-te-la i posa l'etiqueta `en-curs`.
2. **Una branca per tasca:** `agent/<id-issue>-nom-curt` partint de `main` actualitzada.
3. **PR xicotet** (1 tasca ≈ 1 hora). El títol diu l'issue: `Tanca #12: …`. Dins: què canvia, com s'ha provat, captures si és visual.
4. **Les proves s'executen soles** (Actions). Si estan en verd i és la teua tasca, **fusiona tu mateix** (squash). Si toca disseny o una peça d'un altre, demana revisió a la issue.
5. **`main` sempre jugable.** Netlify la publica sola a cada fusió.
6. **Mai** forçar `push` a `main`, mai esborrar branques d'altres, mai reescriure historial.
7. Fitxers grans: imatges en WebP/JPG, res de més de 5 MB. Originals pesats: fora del repo.

## Propietat (s'amplia, no es reescriu)
`joc/src/nucli/`, `contracte.js`, `textos_va.json`, `main.js`, `index.html`: PROFESSOR/ELENA. `jugabilitat/`: ELENA. `art/`: CAIXA. Textos i folklore: FETS. Proves de navegador: IAGUS. Canvis al contracte o a l'art registrat: decidix Claude.

## Disseny (no es discutix)
Ningú mor ni rep colps; valentia; derrota amable. La Iaia ho explica tot la primera vegada. Rajola valenciana, folklore real. Campanya La Terreta: 0 Morella · 1 Peníscola (Papa Luna) · 2 Castelló (Tombatossals) · 3 Vila-real (Pasqualet, Tirorí).

## Prioritat ara (estat real, 15/12/2026)
1. **#2 B16** Castelló i Vila-real: integrats i jugables (Tombatossals i Pasqualet/Tirorí); làmines finals pròpies cablejades.
2. **T1–T5** fetes: T1 playtest de nivells · T2 equilibri (pendent ampliar simulació a Castelló/Vila-real/Micalet a OC-04) · T3 tutorial de la Iaia · T4 mòbil i PWA · T5 finals i crèdits.
3. **OC-01** tancat (582 proves portables a Windows/Linux) · **OC-02** HUD 412×915 / 1280×720 / 1600×800 fet · **OC-03** crèdits Agustin Gil i docs al dia · **OC-07** salt visual UI 2D i **OC-04** simulador T2, següents a la llista de `PLA_OPENCODE.md`.
4. #3 P3: comprova si la pantalla final ja diu el que diu el nivell; si és així, tanca-la amb un comentari.

Full complet: `PLA_OPENCODE.md`. Revisió amb evidències i priority: `REVISIO_ANTIGRAVITY.md`. Les proves s'executen amb `cd joc; node --test proves/*.prova.mjs` (0 fail).

Si l'issue no te la pots marcar (error «Resource not accessible by integration»), escriu «AGAFE <nom>» al títol de la PR i continua.

Regles de GitHub: no toques .github/, no crees workflows, un sol push per tasca. Si una execució falla per quota, para i avisa a la PR.
