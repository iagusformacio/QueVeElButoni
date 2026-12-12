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
