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

## Prioritat ara (issues obertes amb etiqueta `lliure`, per orde)
1. **#2 B16** Castelló i Vila-real (la PR #13 està feta: cal rebase sobre `main`).
2. **#17 T1** playtest automàtic de tots els nivells · **#18 T2** equilibri · **#19 T3** tutorial de la Iaia · **#20 T4** mòbil i PWA · **#21 T5** finals i crèdits (depén de #2).
3. #3 P3: comprova si la pantalla final ja diu el que diu el nivell; si és així, tanca-la amb un comentari.

Les issues T1–T5 són llargues (1–3 h cada una): fes-ne una de començament a fi, amb un sol push al final.

Si l'issue no te la pots marcar (error «Resource not accessible by integration»), escriu «AGAFE <nom>» al títol de la PR i continua.

Regles de GitHub: no toques .github/, no crees workflows, un sol push per tasca. Si una execució falla per quota, para i avisa a la PR.
