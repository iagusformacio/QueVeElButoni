# Decisions d’equilibri · T2

Data de la mesura: **2026-12-12** · font: `joc/mesures/equilibri_20261212.json`.

## Mètode reproduïble

La mesura no necessita navegador:

```sh
node joc/eines/simula_equilibri.mjs --partides 200 --segons 1200 \
  --sortida joc/mesures/equilibri_20261212.json
```

- 200 llavors numerades de l’1 al 200 per nivell i perfil.
- 3 perfils senzills, amb construcció i encanteris pels serveis reals del joc:
  1. **Cau i Forn**;
  2. **Reserva i ordre** (Sac i `Que ve el Butoni` davant d’una colla);
  3. **Més mans** (fins a tres Butonis cridats i la mateixa ordre).
- El bucle, les onades, la Valentia, el Pou, els finals i l’economia són els
  reals. La connexió de campanya també limita el Pou als monstres admesos per
  cada nivell.
- No hi ha DOM, WebGL, àudio ni rellotge de paret. Una repetició de la llavor 1
  per a cada combinació ha donat la mateixa firma (`determinisme.correcte` és
  `true`).
- Una partida sense `JOC_FI` als 1.200 s es registra com **«sense fi al límit»**
  i compta com a no-victòria; no es disfressa de derrota.

El JSON inclou cada registre individual, els hashes SHA-256 de les dades, les
mitjanes de caramels sobrants i de durada, a més de les taules resumides.

## Resultat final (200 × 3 perfils)

| Nivell | Victòries | Derrotes | Sense fi al límit | Victòria | Objectiu | Caramels sobrants mitjans | Durada mitjana fins al fi |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Morella | 554 / 600 | 12 | 34 | **92,33 %** | ≈90 % | 1.111,33 | 363,47 s |
| Peníscola | 456 / 600 | 0 | 144 | **76,00 %** | ≈75 % | 1.137,77 | 444,32 s |

Desglossament de victòries: Morella **94 % / 88 % / 95 %** i Peníscola
**74 % / 79,5 % / 74,5 %** per als perfils 1, 2 i 3 respectivament. Això deixa
un marge amable: cap perfil habitual baixa molt del rang del seu nivell.

## Ajust aplicat

La primera passada, amb les dades anteriors, va donar 78,67 % a Morella i
53,83 % a Peníscola (600 partides per nivell). No s’han retocat colps ni vida:
la correcció conserva la derrota amable i treballa amb colles i Valentia.

1. **Morella:** onades de **2 / 4 / 8** en lloc de 2 / 5 / 10.
   La primera continua entrant als 75 s i els intervals de calendari no canvien.
2. **Peníscola:** onades de **4 / 7 / 9** en lloc de 4 / 7 / 12. Es mantenen
   la porta, el Papa Luna i les tres onades; només s’alleugereix l’última colla.
3. **Bruixeta:** `valentia: 60` explícita. La seua `vida: 70` de compatibilitat
   no canvia; simplement necessita menys ensurts per decidir tornar a casa.
   És coherent amb la regla que ningú mor ni rep colps.

Amb esta combinació, les dos dades carregables queden dins dels objectius
aproximats sense fer que el nivell bàsic siga automàtic.

## Cobertura pendent, declarada explícitament

`dades/nivells/index.json` anuncia Castelló i Vila-real, però falten físicament:

- `joc/dades/nivells/castello.json` — objectiu pendent: ≈60 %;
- `joc/dades/nivells/vilareal.json` — objectiu pendent: ≈50 %.

Per tant **no s’han inventat nivells ni percentatges** per a ells. El simulador
els marca `noSimulables` i acabarà d’incloure’ls automàticament quan existisquen
els dos JSON. Cal tornar a executar la mateixa ordre abans de declarar T2
calibrada per als quatre pobles.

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

**Equilibri (mesurat amb el simulador de la branca abans de fusionar amb `main`; aquell fitxer
ja no existix: cal reexecutar `joc/eines/simula_equilibri.mjs` per a xifres oficials):**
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

## T2 · Diagnòstic del punt mort de Peníscola (proposta, no aplicada)

Amb el balanç antic (llavor 1, passiva), Peníscola no acabava mai: les tres onades
surten, però els dos carabassa que queden (objectiu `monstres`, velocitat 1,4) persegueixen
butonis que fugen més ràpid (1,2 × velocitat base). Hi ha un **punt mort**: els carabassa
no els atrapen i la victòria per onades exigix zero invasors vius. Eina:
`node joc/eines/diagnostic_peniscola.mjs` (imprimix cada minut els herois i la distància als monstres).

**Mesura amb l'equilibri actual de `main` (20 llavors, passiva, `diagnostic_peniscola.mjs`):**
12 victòries per onades (60 %) i **8 punts morts** (40 %, acaba per temps a 1800 s). Amb el balanç
antic el punt mort era al 100 %; el reajust de colles i valentia de #23 l'ha reduït, però no l'ha
tret. `simula_equilibri.mjs` (de `main`) no es pot executar sencer: falla a Castelló amb «nivell
bloquejat» (el filtre de campanya no desbloqueja els nivells en el simulador). Cal arreglar-lo
abans de tindre xifres oficials per als quatre pobles.

Opcions (el punt mort afecta el 40 % de les partides passives) per a ELENA (`jugabilitat/`) i Claude (contracte):
(a) temps màxim de persecució abans d'anar a la Perola; (b) què passa si la Perola arriba a 0
amb invasors vius (a Peníscola no és derrota); (c) velocitat de fugida dels butonis.

## Ronda 23:40 · Targeta «Ha arribat pel Pou» i retocs de CSS

- **Retrats i Iaia pintats.** La targeta pinta els WebP de `recursos/` (`retrat_<tipus>.webp`, `iaia_explicant.webp`). Abans sempre mostrava SVG perquè el mòdul no passava la ruta. Es van retirar els SVG de reserva: si un fitxer no carrega, la caixa queda buida.
- **Iaia sempre explicant** a la targeta, com ha demanat la persona. La taula `EXPRESSIO` (sorpresa/preocupada per tipus) queda sense ús; es reactiva canviant `IAIA_CARD`.
- **Art:** cap imatge generada. Tots els WebP de retrat i de Iaia són de `main` i pesen menys de 500 KB (el més gran, 340 KB).
- **CSS (`arranjament.css`, regles petites):** en mòbil, la pastilla «Vendre» va sota el contingut i no tapa «Criatures». En apaisat i escriptori, el botó «? com es juga» es mou a l'esquerra del retrat de la Iaia. Mesurat amb Chromium a 9 mides de pantalla.
- **Pendent, no tocat:** la línia d'informació del panell de compra («… atrau una Bubota · 1 casella») encara es talla a 360 px.
