# Guió de la primera partida (T3 · issue #19)

Què és: el recorregut que ha de fer una persona que no ha vist el joc, de menú a la primera
partida, i què li diu la Iaia en cada pas. Cada línia és una clau de `dades/textos_va.json`
(o de `src/jugabilitat/tutorial/textos.js`) i només es diu **una vegada** (flags de partida).

Estat: revisat **pel codi i amb proves de Node**. Les captures de pantalla i la prova tàctil
real necessiten un navegador, i no n'hi ha a l'entorn de desenvolupament. Pendent: fer-les
a mà (escriptori i mòbil) i adjuntar-les a la PR.

## Flux

| # | Moment | Qui parla / què passa | Mecànica | Clau |
|---|--------|------------------------|----------|------|
| 1 | Entra a la partida | La Iaia es presenta | Benvinguda | `mentora.tutorial.benvinguda` |
| 2 | Primer clic a una paret | Cava el pas cap al Pou | Cavar | `mentora.tutorial.cavar` |
| 3 | Mira el Pou | Per on entren els invasors | Pou | `mentora.tutorial.pou` |
| 4 | Vol construir | Cau i Forn | Construir (caramels) | `mentora.tutorial.cau_forn` |
| 5 | Caramels a la Perola | Cal un Sac | Caramels / Sac | `mentora.tutorial.sac` |
| 6 | Agafa un monstre | La Mà i l'espardenyada | Mà | `mentora.tutorial.ma` |
| 7 | Primer esglai d'un xiquet | **El BU espanta** (nova) | BU | `mentora.tutorial.bu` |
| 8 | Primer xiquet que perd valentia i fuig | **Valentia** (nova) | Valentia | `mentora.tutorial.valentia` |
| 9 | Primera onada | Avís abans de la porta | Onades | `mentora.onada.avis_previ`, `mentora.onada.entrada` |
| 10 | Sona la campana / cada hora | Els monstres cobren | Sou | `mentora.tutorial.sou` |

Els passos 2–6 i 9–10 ja existien. Els passos 7 i 8 són els que faltaven.

## Què s'ha canviat per cobrir els que faltaven

- `dades/textos_va.json`: dues claus noves, `mentora.tutorial.valentia` i `mentora.tutorial.bu`.
- `src/contingut/mentora/director.js`: escolta `EV.SO`:
  - `heroi_fuig` (un xiquet fuig per valentia) → línia de valentia.
  - `esglai` (un Butoni espanta un xiquet) → línia del BU.
  Totes dues passen per `pas()`, així que només es diuen una vegada per partida.
- `proves/t3_mentora_primera_vegada.prova.mjs`: quatre proves (claus, una sola vegada, i que
  un so que no és d'aquests no diu res).

## Pendent (per fer amb navegador)

- Captures de cada pas en escriptori (1280×720) i en mòbil (390×844, tàctil).
- Comprovar que les línies no es tapen entre elles amb la cua de prioritats.
