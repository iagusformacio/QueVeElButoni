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
1. **Peníscola no acaba mai la partida en el simulador.** Les tres onades es llancen abans
   dels 315 s, però dos invasors es queden vius fins als 1800 s i la victòria exigix zero
   herois. Cal saber si és un límit del simulador (el Papa Luna no els arriba) o un problema
   de disseny real. És la primera cosa a mirar.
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
