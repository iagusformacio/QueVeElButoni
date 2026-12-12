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

| Nivell | Victòries | Derrotes | Sense fi al límit | Victòria | Objectiu | Caramels sobrants mitjans |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Morella | 183 / 600 | 48 | 369 | **30,50 %** | ≈90 % | 1.090,63 |
| Peníscola | 431 / 600 | 0 | 169 | **71,83 %** | ≈75 % | 1.271,14 |

Els valors baixos —sobretot a Morella— són una regressió clara respecte de la mesura històrica amb els horaris anteriors; no es maquillen com un equilibri aconseguit. La majoria dels registres sense final encara conserven caramels (mínim 905 a Morella i 955 a Peníscola), mentre que els monstres s’han perdut i queden invasors vius o el límit s’esgota. Una prova exploratòria amb el doble de caramels inicials en les 10 primeres llavors no va millorar Morella (12/30 victòries amb les dades actuals contra 11/30 amb el doble) i només va canviar Peníscola de 23/30 a 24/30. Per tant **no s’han augmentat els caramels**: la mesura no assenyala falta de saldo com a causa, i inflar-lo no resol els casos sense final. Les xifres actuals queden registrades perquè una ronda posterior d’equilibri puga tractar el comportament de combat amb dades, sense alterar la pauta d’horaris acordada.

## Cobertura i històric

Els cinc horaris es validen automàticament, però el simulador T2 encara només avalua Morella i Peníscola. La cobertura de Castelló i Vila-real queda pendent d’una estratègia de simulació que complete els requisits B16; el Micalet necessita una cobertura específica fora de l’índex de campanya. Les mencions anteriors d’aquest document a fitxers de nivells inexistent i a resultats de 92,33 % / 76,00 % descriuen la mesura antiga, no l’estat actual.

## Procedència de la Bubota pintada

`joc/recursos/retrats/retrat_bubota.webp` s’ha generat amb l’eina d’imatges d’Arena el 2026-12-12 (boira pintada amb ulls de brasa, sense llençol) i convertit de PNG a WebP amb ImageMagick. No s’ha usat cap imatge externa ni material de tercers; és una imatge generada per IA i no se li atribuïx cap llicència CC o de banc d’imatges. La seua utilització queda subjecta als termes del servei de generació d’Arena. El fitxer final és 512×512 i menor de 500 KB. La Iaia usa el WebP existent `joc/recursos/iaia/iaia_explicant.webp`.
