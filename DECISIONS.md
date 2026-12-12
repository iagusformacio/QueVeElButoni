# DECISIONS

Registre de decisions d'equilibri i de procés. Cada entrada diu què es va decidir, per què
i amb quines dades.

## T2 · Simulador d'equilibri (issue #18) — estat: **parcial**

**Eina:** `joc/eines/simulador_campanya.mjs`. Juga cada nivell amb el motor i els mòduls reals,
sense navegador, amb tres estratègies del jugador (`passiva`, `cava`, `cava_sales`). Mesura
% de victòria, caramels que sobren, segons de partida i estrelles. Ús:
`node eines/simulador_campanya.mjs --llavors 200 --json sortida.json`.

**Limitacions conegudes del simulador:**
- Les estratègies són models simples de jugador, no una persona. `cava` cava cap a la porta
  dels herois, `cava_sales` també construïx sales de 3×3 prop de la Perola i guarda una
  reserva del 35 % dels caramels inicials.
- Castelló i Vila-real no hi són encara (són l'issue #2, en una altra branca). El simulador
  els detecta sols quan el fitxer `dades/nivells/<id>.json` existix.

**Resultats de la base (60 llavors per cel·la, sense cap canvi d'equilibri):**

| Nivell | Estratègia | Victòria | Caramels sobrants | Segons (victòria) | Segons (derrota) |
|---|---|---|---|---|---|
| Morella | passiva | 0 % | — | — | 777 |
| Morella | cava | 0 % | — | — | 528 |
| Morella | cava_sales | 100 % | 2 | 352 | — |
| Peníscola | passiva | 0 % | — | — | 1800 (temps) |
| Peníscola | cava | 0 % | — | — | 1800 (temps) |
| Peníscola | cava_sales | 0 % | — | — | 1800 (temps) |

**Objectiu d'equilibri (issue):** Morella ≈ 90 %, Peníscola ≈ 75 %, Castelló ≈ 60 %, Vila-real ≈ 50 %.

**Què cal per tancar l'issue (no fet):**
1. **Peníscola no acaba mai la partida: és un problema de disseny del joc, no del simulador.**
   Diagnòstic (`node eines/diagnostic_peniscola.mjs`, llavor 1):
   - Les tres onades surten abans de 315 s. Després, els 5 butonis (obrers) no moren mai.
   - Els carabassa (objectiu `monstres`, vida 140, velocitat 1,4) persegueixen els butonis.
     Un butoni que fuig va a `velocitatFugint` 1,2 × velocitat base, és a dir més ràpid
     que el carabassa. Resultat: **punt mort**. Durant tota la partida els carabassa estan a
     menys de 5 caselles d'un butoni, els butonis fugen i no es retroben mai.
   - La victòria per onades (`victoria_onades.js`) exigix que no quede cap invasor viu. Per
     tant mai no arriba, i la partida acaba per temps (1800 s).
   - Com que `objectiu: monstres` no ataca la Perola, la Perola no es perd per cap via.
   - **Experiment (fora del repo, monkeypatch):** si un heroi «monstres» persegueix més de 45 s,
     passa a `perola`. Resultat: `cava_sales` perd a 213 s (abans 0 %), però `passiva` i `cava`
     segueixen a 1800 s. La Perola arriba a 0 però **no és derrota a Peníscola**
     (`derrota`: `saldoZero`, `carregaRecuperable`), i els herois que queden vius bloquegen la
     victòria. És un segon punt mort, de disseny.
   - Decisions per a ELENA (`jugabilitat/`, `equilibri.json`) i Claude (contracte): (a) un
     temps màxim de persecució abans d'anar a la Perola; (b) què passa quan la Perola és a 0 i
     queden invasors vius (derrota immediata o retirada); (c) si els butonis han de fugir a
     la mateixa velocitat que els herois. Cal triar abans de tornar a mesurar.
2. Afinar onades, costos i valentia amb la taula de dalt com a referència, i repetir amb 200
   llavors.
3. Castelló i Vila-real, quan #2 entre a `main`.

Cap canvi d'equilibri s'ha fet en esta fase: sense Peníscola resolta no hi ha on mesurar l'efecte.

## T3 · Tutorial de la Iaia (issue #19) — estat: **codi fet, proves de navegador pendents**

- Les mecàniques valentia i BU no tenien cap línia de la Iaia. S'han afegit
  `mentora.tutorial.valentia` i `mentora.tutorial.bu`, disparades la primera vegada
  (`heroi_fuig` i `esglai`).
- El guió complet és a `joc/eines/guio_primera_partida.md`.
- Pendent: captures en escriptori i mòbil, i la prova tàctil real.

## T4 · Mòbil i PWA fora de línia (issue #20) — estat: **precache fet, rendiment pendent**

- El service worker precachejava una llista escrita a mà (unes 40 entrades), i faltaven mòduls. Ara
  la llista surt del disc: `node eines/genera_precache.mjs` (204 fitxers, ~5 MB). La prova
  `proves/t4_precache.prova.mjs` falla si la llista es desfasa o si falta un fitxer.
- Versió de caché: `butoni-v1-20261212-t4`.
- Botons tàctils: ja tenen 44 px mínim (`estils.css`, `recerca.css`, `mapa_terreta.css`);
  els de `tactil.js` en tenen 48. No hi ha res a canviar.
- Pendent: fps amb CPU 4× i la prova amb la xarxa tallada. No es poden fer sense navegador
  (Chromium no es pot descarregar des d'este entorn).

## Temps de preparació de les onades (decisió de la persona) — estat: **fet**

Regla, aplicada a tots els nivells (`dades/nivell1.json`, `dades/nivells/*.json`): la partida
comença a les 20:00. Preparació = minuts entre l'inici (o l'onada anterior) i l'onada.
- Abans de la 1a: **10 min** → 20:10.
- Abans de la 2a: **15 min** → 20:25.
- Abans de la 3a i següents: **20 min** → 20:45, 21:05, 21:25 (Micalet, 5 onades).
- Mai més de 25 min. La prova `proves/preparacio_onades.prova.mjs` falla si es trenca.

Els esdeveniments lligats a una onada (avisos «d'ací X minuts», revelacions, música) es mouen
amb la seua onada, perquè la narrativa no quede desfasada. La mitjanit (24:00) no es toca.
Definició d'interpretació: la mesura és entre hores d'inici consecutives (no entre el final
d'una onada i l'inici de la següent). Si la persona vol l'altra, cal reobrir aquesta entrada.

**Equilibri (`eines/simulador_campanya.mjs`, 60 llavors):**
- Morella `cava_sales`: 96,7 % de victòria (abans 100 %), caramels sobrants 105, victòria a 365 s.
  Dins de l'objectiu (~90 %). **Caramels: sense canvi.**
- Peníscola: 0 % a les tres estratègies, igual que abans. El bloqueig és el punt mort de
  disseny (vegeu l'entrada T2), no el temps. **Caramels: sense canvi**, perquè ajustar-los
  no tindria efecte mentre hi haja el punt mort.
- Micalet: el simulador no el cobrix (només llig `nivells/` i la victòria del Micalet és la
  Fallera, no les onades). Mesurat a mà: un Micalet passiu perd a **20:54 (~272 s)**; abans
  arribava a 21:00+. **Risc a vigilar** si el jugador no construïx res a la primera onada.
  No s'ha canviat cap caramel del Micalet: cal una partida amb jugador (navegador, IAGUS).

**Proves ajustades al calendari nou** (cap prova relaxada; cada una recalcula els seus minuts):
`onades_r19_avis`, `r19_4a_avis_onada`, `b13_partida`, `b13_morella`. Una prova d'ELENA
(`t01_tutorial_rellotges_elena`, «primera hora de nit als 300 s») no pot esperar 300 s reals
perquè la partida passiva acaba als 272 s: ara salta el rellotge a 299 s i comprova el mateix
(l'hora 21 es dispara una sola vegada).
