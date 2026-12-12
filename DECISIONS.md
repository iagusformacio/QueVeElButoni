# Decisions d’equilibri · T2

> La mesura original de sota és històrica: les xifres i l'ajust de Peníscola
> queden substituïts per la mesura «Retirada de Peníscola» al final del document.
> Castelló i Vila-real ja tenen fitxer a main; no s'han tornat a mesurar ací.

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


## T2 · Diagnòstic de la PR #22 (situació anterior a la retirada)

S'ha recuperat `joc/eines/diagnostic_peniscola.mjs` de la PR #22 sobre el
main actual, sense portar els canvis de tutorial, PWA ni el simulador de la PR.
El diagnòstic anterior mostrava un punt mort: els carabassa persegueixen els
Butonis que fugen més ràpid, i mentrestant no netegen l'onada ni buiden la
Perola. El final B14 necessita que no quede cap invasor i, a més, almenys un
caramel. Un experiment de la PR que redirigia la persecució a la Perola no
resolia les estratègies passiva i cava: gastar fins a zero tampoc era derrota.
Les 60 llavors de la PR, amb el seu simulador i els seus fitxers d'aleshores,
acabaven per límit de 1.800 s a Peníscola; no són comparables directament amb
la mesura formal anterior de main ni amb la nova.

## Retirada de Peníscola · decisió i mesura del 12-12-2026

- Als **90 s de simulació des de l'inici de l'última onada**, els invasors
  vius, inclosos els entrants tardans, inicien la retirada cap al Cau. La pausa
  atura el compte. Deixen la càrrega robada recuperable i no donen Por extra.
  Caminen per rutes reals; si no poden arribar o estan retinguts, després de
  30 s deixen de bloquejar el final. La cua d'entrada continua comptant.
- La victòria i les estreles continuen usant el final B14: les tres onades
  netes, dos segons de neteja i el mínim de caramels del nivell. Per evitar un
  altre punt mort, si després dels 90 s i 60 s més ja no hi ha invasors ni cua
  i el saldo és zero, es resol com a derrota `saldo_retirada`, fins i tot si
  s'ha gastat l'últim caramel o encara hi ha càrrega recuperable. Abans d'eixe
  límit es conserven les regles normals de recuperació i derrota.
- Per compensar que la retirada converteix en victòria partides abans sense fi,
  la tercera onada passa de 9 a **19** invasors (14 fantasmes, 2 carabassa,
  3 bruixetes); les altres continuen en 4 i 7. Els caramels inicials de la
  Perola passen de 2.400 a **2.450**, i el total per a estreles de 3.000 a
  **3.050**. Cap estadística global d'altres nivells no canvia.

### Nova mesura formal, 200 llavors × 3 perfils de main

Font completa: `joc/mesures/equilibri_peniscola_retirada_20261212.json`.
Mateix simulador i perfils descrits a «Mètode reproduïble», limitat a Peníscola,
1.200 s màxim, llavors 1–200. Les repeticions de la llavor 1 són deterministes.

| Perfil | Victòries | Derrotes | Sense fi | Victòria |
| --- | ---: | ---: | ---: | ---: |
| Cau i Forn | 106/200 | 94 | 0 | 53 % |
| Reserva i ordre | 200/200 | 0 | 0 | 100 % |
| Més mans | 126/200 | 74 | 0 | 63 % |
| **Total** | **432/600** | **168** | **0** | **72 %** |

El 72 % està a tres punts de l'objectiu aproximat del 75 %, però la diferència
entre perfils és gran: no vol dir que cada estil tinga un 75 % de victòries.
La mostra no representa persones reals. No s'ha repetit la mesura dels altres
nivells. Per reproduir la mostra exacta des de l'arrel:

```sh
node --input-type=module -e "import {executarMesura} from './joc/eines/simula_equilibri.mjs'; import {writeFileSync} from 'node:fs'; const m=await executarMesura({partides:200,nivells:['peniscola']}); writeFileSync('joc/mesures/equilibri_peniscola_retirada_20261212.json',JSON.stringify(m,null,2)+'\n');"
```

### Comparació amb les estratègies de la PR #22

Amb el simulador original de la PR extret temporalment del commit `b86f36f9`,
les dades i motor actuals, i 60 llavors per estratègia: **passiva 60/60** i
**cava 60/60** victòries, cap sense fi; **cava_sales 0/60** victòries (60
derrotes per saldo, cap sense fi). Són perfils diferents dels tres de main i
no s'han de barrejar amb el 72 %. Les proves `b14_retirada_90s.prova.mjs`
reprodueixen les estratègies passiva i cava i comproven també termini, pausa,
càrrega, cua, ruta bloquejada, saldo zero i aïllament respecte de Morella.


## Ronda 23:40 · temps de preparació d'onades

El rellotge comença a les 20:00. En Micalet, Morella, Peníscola, Castelló i
Vila-real les onades comencen a **20:10, 20:25, 20:45** i, si n'hi ha més,
**21:05 i 21:25**. Els avisos i els esdeveniments relacionats s'han avançat.
La prova `calendari_onades.prova.mjs` revisa tots els fitxers de nivell, els
intervals 10/15/≤20 i el sostre absolut de 25 minuts.

Mesura reproduïble: `node joc/eines/simula_equilibri.mjs --partides 20 --segons
1200 --sortida joc/mesures/equilibri_onades_20261212.json`. El simulador ara
obre també Castelló i Vila-real amb els prerequisits reals de campanya; abans
fallava en arribar a Castelló. Són 20 llavors × 3 perfils, no persones reals.

| Nivell | Victòries | Derrotes | Sense fi als 1.200 s |
| --- | ---: | ---: | ---: |
| Morella | 21/60 | 7 | 32 |
| Peníscola | 60/60 | 0 | 0 |
| Castelló | 0/60 | 3 | 57 |
| Vila-real | 0/60 | 1 | 59 |

**Limitació important:** no es pot afirmar que els quatre nivells estiguen
calibrats ni que els zeros siguen derrotes: la majoria són partides sense final.
Els perfils no controlen expressament els objectius dels gegants de Castelló i
Vila-real; cal un playtest i estratègies específiques. No s'han apujat els
caramels a cegues: la majoria de partides sense final conserven saldo i més
caramels no demostren resoldre els bloquejos. La mesura antiga de Peníscola
(72 %) pertany al calendari anterior i no és el resultat actual.
