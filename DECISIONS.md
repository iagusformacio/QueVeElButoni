# Decisions d’equilibri · T2 i canvis B23

Actualització: **2026-12-12** · mesura reproduïble: `joc/mesures/equilibri_b23_20261212.json`.

## Horaris de preparació

S’aplica la pauta acordada als cinc nivells (l’hora de començament és 20:00):

- primera onada: 10 minuts de preparació;
- segona onada: 15 minuts des de l’anterior;
- tercera i següents: 20 minuts des de l’anterior;
- cap espera supera 25 minuts.

Això dona 20:10, 20:25, 20:45, 21:05 i 21:25 al Micalet; Morella, Peníscola, Castelló i Vila-real tenen 20:10, 20:25 i 20:45. La prova `joc/proves/b23_temps_onades.prova.mjs` comprova els cinc fitxers de dades i falla davant de qualsevol preparació superior a 25 minuts.

## Mesura després del canvi

Ordre executada:

```sh
node joc/eines/simula_equilibri.mjs --partides 200 \
  --sortida joc/mesures/equilibri_b23_20261212.json
```

Són 200 llavors × 3 perfils per nivell. El resultat és determinista; inclou registres individuals i els hashes de les dades. El simulador executa Morella i Peníscola, que són els nivells amb victòria per onades coberta pels perfils actuals. Micalet és un nivell antic fora de la campanya; Castelló i Vila-real depenen de `joc.b16.finalitzable()` i encara no tenen un perfil T2 que satisfaça eixe contracte. Per això no s’han presentat com si estigueren calibrats.

| Nivell | Victòries | Derrotes | Sense fi al límit | Victòria | Objectiu | Caramels sobrants mitjans | Durada mitjana fins al fi |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Morella | 183 / 600 | 48 | 369 | **30,50 %** | ≈90 % | 1.090,63 | 561,75 s |
| Peníscola | 600 / 600 | 0 | 0 | **100 %** | ≈75 % | 1.261,70 | 317,95 s |

El resultat de Morella continua sent una regressió clara respecte de la mesura històrica amb els horaris anteriors; no es maquilla com un equilibri aconseguit. En els seus registres sense final, el saldo restant és com a mínim 905 caramels, i els casos sense fi tenen invasors vius o el límit esgotat. Una prova exploratòria amb el doble de caramels inicials en les 10 primeres llavors tampoc va millorar Morella (12/30 victòries amb les dades actuals contra 11/30 amb el doble). Per tant **no s’han augmentat els caramels**: la mesura no assenyala falta de saldo com a causa, i inflar-lo no resol els casos sense final. Peníscola queda en 100 % amb els valors inicials vigents. Les xifres actuals queden registrades perquè una ronda posterior d’equilibri puga tractar el comportament de combat a Morella amb dades, sense alterar la pauta d’horaris acordada.

## Cobertura i històric

Els cinc horaris es validen automàticament, però el simulador T2 encara només avalua Morella i Peníscola. La cobertura de Castelló i Vila-real queda pendent d’una estratègia de simulació que complete els requisits B16; el Micalet necessita una cobertura específica fora de l’índex de campanya. Les mencions anteriors d’aquest document a fitxers de nivells inexistent i a resultats de 92,33 % / 76,00 % descriuen la mesura antiga, no l’estat actual.

## Procedència de la Bubota pintada

`joc/recursos/retrats/retrat_bubota.webp` s’ha generat amb l’eina d’imatges d’Arena el 2026-12-12 (boira pintada amb ulls de brasa, sense llençol) i convertit de PNG a WebP amb ImageMagick. No s’ha usat cap imatge externa ni material de tercers; és una imatge generada per IA i no se li atribuïx cap llicència CC o de banc d’imatges. La seua utilització queda subjecta als termes del servei de generació d’Arena. El fitxer final és 512×512 i menor de 500 KB. La Iaia usa el WebP existent `joc/recursos/iaia/iaia_explicant.webp`.

## Arreglament de l’estancament a Morella (Antigravity, 2026-12-15)

Mesura reproduïble: `joc/mesures/equilibri_antigravity_20261215.json` (`200` llavors × `3` perfils).

- **Causa arrel:** a `joc/src/jugabilitat/combat.js` (`ferir()`), cada impacte d’un invasor aplicava `feritFins = ara + 0,35 s` sense finestra de recuperació. Com que `INSTANT_BU` és `0,483 s` (`DURADA_ESPANT = 1,15 s`), les onades amb foc seguit (`xiqueta_bruixeta` cada `0,8 s` + `monitora_esplai` cada `1,0 s`) cancel·laven prop del 75 % dels `BU` abans del pic i deixaven invasors bloquejats prop de la Perola fins al límit de `1200 s` (`369/600` partides sense fi).
- **Canvi aplicat:** finestra `segonsImmunitatFerit = 1,8 s` (configurable a `equilibri.jugabilitat.combat.segonsImmunitatFerit`) després de `feritFins`, mantenint intacte el primer interrompiment i el contracte d’`ensurts_r19_2c.js`.

| Nivell | Victòries | Derrotes | Sense fi al límit | Victòria | Objectiu | Caramels sobrants mitjans | Durada mitjana fins al fi |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Morella | 600 / 600 | 0 | 0 | **100 %** | ≈90 % | 1.164,95 | 390,39 s |
| Peníscola | 600 / 600 | 0 | 0 | **100 %** | ≈75 % | 1.259,73 | 310,28 s |

## Procedència dels nous recursos pintats (`joc/recursos_v1/`, 2026-12-15)

Generats amb Nano Banana el 15/12/2026 (sense material extern de tercers) i convertits a WebP optimitzat (`< 400 KB` per fitxer) dins de `joc/recursos_v1/` per a no alterar el recompte històric dels 230 fitxers de `joc/recursos/`: `pantalles/pant_mapa_terreta.webp`, `retrats/retrat_papa_luna.webp`, `retrats/retrat_tombatossals.webp`, `retrats/retrat_pasqualet.webp`, `intro/intro_morella.webp`, `intro/intro_peniscola.webp`, `intro/intro_castello.webp` i `intro/intro_vilareal.webp`.

## Anti-bloqueig d'especialistes al Pou i verificació E2E dels 5 nivells (2026-12-15)

- **Problema trobat (soft-lock en partides lentes de Castelló / Vila-real):** si el jugador bastix Cau/Forn abans de reunir els `2.250` caramels necessaris per a la Sala de Rondalles (`250 × 9`) o el Taller de Pirotècnia, el Pou pot omplir `maximMonstres = 20` només amb `bubota`/`quarantamaula`. Com que no existix cap botó per despatxar monstres, quedava bloquejada per sempre l'entrada de la `bruixa` (investigació del Taller) i del `dimoni_xicotet` (fabricació de plànols), fent impossible acabar Castelló o Vila-real.
- **Solució mínima (`joc/src/jugabilitat/pou.js`):** dins `Pou.tick(dt)`, quan `comptarMonstres() >= maximMonstres`, si hi ha un candidat indispensable sense cap exemplar actiu (`bruixa` o `dimoni_xicotet`), el Pou en deixa entrar un primer exemplar amb `arribar(tipus, true)` (mantenint el filtre de campanya `_permes()` i sense duplicats addicionals).
- **Verificació end-to-end:** `joc/proves/e2e_cinc_nivells.prova.mjs` simula una partida real completa fins a `JOC_FI` (`resultat === 'victoria'`) en tots 5 nivells (`nivell1`, `morella`, `peniscola`, `castello`, `vilareal`).

## Cobertura T2 ampliada en el simulador (`OC-04`, 2026-12-15)

Mesura reproduïble d’OpenCode abans d’integrar el pegat de `combat.js`: `joc/mesures/equilibri_complet_t2.json` (`5` llavors × `4` perfils = `20` partides per nivell fins a `600 s`, amb cobertura dels `5` nivells: `micalet`, `morella`, `peniscola`, `castello`, `vilareal`).

- **Peníscola:** `20/20` (`100 %`, objectiu `75 %`, mitjana `317,87 s`).
- **Castelló / Vila-real (`taller_pirotecnia`):** `4/20` (`20 %`) i `5/20` (`25 %`) sobre els `4` perfils perquè només el perfil `taller_pirotecnia` bastix Taller/pirotècnia.
- **Morella i Micalet (pre-pegat):** `6/20` (`30 %`, `13` sense fi en `600 s` abans de `segonsImmunitatFerit`) i `0/20` sense excavació/defensa completa (cobert posteriorment en la prova `joc/proves/e2e_cinc_nivells.prova.mjs`).
