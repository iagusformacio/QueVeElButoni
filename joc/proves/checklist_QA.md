# Checklist QA — Fita F5 «Obra mestra»

Propietari: **PROFESSOR**. Creada el **2026-10-27**, **ampliada el 31/10** (Q-01…Q-04). Contracte 1.1.0.

No tanca el joc: és la llista per a jugar de principi a fi sense errors i que faça goig. Les proves
Node **no** substitueixen `JUGAR.bat` al navegador.

> **Què ha canviat el 31/10.** La llista deia «Node 80/80» i «cua crítica E11 + F6». Hui hi ha **347
> proves**, una **auditoria de 18 comprovacions**, un **porter automàtic de 41 punts** i un **fum del
> zip complet**. La llista d'ara avall (**§0** i **§5-bis**) diu, punt per punt, **com es comprova**
> cada cosa i **qui** la pot comprovar: el que és automàtic no cal que el IAGUS el mire, i el que és
> humà ningú no el pot suplir amb un script.

---

## 0. Estat al 31/10 (el que ja està comprovat sol)

| què | com es comprova | resultat |
|---|---|---|
| proves de Node | `node --test proves/*.prova.mjs` | **347/347** |
| auditoria sencera (18) | `bash eines/audita_tot.sh` | **18/18** |
| porter automàtic (41 punts, navegador) | `node eines/porter_navegador.mjs` | **41/41 · OK** |
| el zip complet arranca i es juga | `node eines/porter_complet.mjs --joc …` | **6/6** |
| 6,5 min de joc simulat · Micalet | `node eines/smoke_partida.mjs --minuts 6.5` | **6/6** |
| 6,5 min de joc simulat · Morella | `… --nivell morella` | **8/8** |
| el joc en una subcarpeta web | `node eines/desplegament.mjs` | **6/6** |
| el **zip complet desempaquetat** arranca i juga | `node eines/porter_complet.mjs --joc /tmp/ent/joc` | **6/6** |
| la nit de Morella **dins del zip complet** | `node eines/smoke_nit.mjs --joc /tmp/ent/joc --nivell morella --guanyar` | **8/8** |
| llançadors del lliurament | `bash eines/prova_llancadors.sh --zip …` | tot verd |
| fuzz de connectivitat | dins de `audita_tot.sh` | 18.000 mapes · OK |

Les 18 comprovacions d'`audita_tot.sh`: proves de Node · imports · PWA · textos · contracte ·
esdeveniments · dades · mòbil · nivells · valencià · sintaxi (`node --check`) · paranys de JS
(`.dataset =`, `.style =`) · **els dos rellotges** (`temps.sim` per a durar) · **enllaços i recursos**
· **offline sencer** (`ESSENCIALS` vs imports diferits) · **fuzz** · **llançadors** · **les victòries
dels nivells** (que cada nivell tinga una manera de guanyar que el codi sàpia fer) · disc.

**El que queda és humà.** Està a §5 i §5-bis, i s'ha de fer amb la GPU d'un ordinador de debò: el
Chromium d'este contenidor dibuixa per programari i no val per a jutjar com es veu ni com va.

---

## 1. Bateria Node (disc, 2026-10-27 nit)

Des de `joc/`:

```
node proves/jugabilitat.prova.mjs   → 14/14
node proves/e1e5.prova.mjs          → 8/8
node proves/nucli.prova.mjs         → 22/22
node proves/contracte.prova.mjs     → 33/33
node proves/contingut.prova.mjs     → 3/3
```

**80/80.** Sense `three` a Node: l’art no té smoke. `node --check` als JS nous.

---

## 2. Fites (què demostra cada una)

| Fita | Què cal veure | Disc | Falta |
|---|---|---|---|
| F1 Primera palada | Cau 3D, Butonis caven, Sac, caramels | Motor + art L1 + jugabilitat L1 | Prova humana al visor |
| F2 Que ve el Butoni | Pou, monstres, necessitat, UI | L2 integrat | Idem |
| F3 Truc o tracte | Onades, combat, Racó, F3 números | L3 + D1 F3 | D2 (IAGUS, en curs): `userData.modul` |
| F4 Fallera Embutida | Trampes, encanteris, recerca, Cremà | E1–E10 + C5–C8 + F4 guió | E11 façana `construir`/`llancar`; F6 panell `{s}`; C9 projectils |
| F5 Obra mestra | Partida completa, valencià, 60 fps | Equilibri L5 al JSON | Esta llista + `JUGAR.bat` |

---

## 3. Tauler obert (bloqueja F5)

| id | Qui | Fitxer | Per què QA el nota |
|---|---|---|---|
| **D2** | IAGUS (22:17Z) | 5 JS motor | F3 no sap de qui són els draw calls |
| **D3** | lliure (IAGUS) | `atribucio.js` + 1 línia F3 | Desglossament; no espera D2 |
| **E11** | lliure (ELENA) | `servei.js` | El panell/ordres volen `joc.construir` / `joc.llancar` (F.11 encara no els llista; E10 ja delega) |
| **F6** | FETS des de 11:42 | `panells.js` | No mostra `ui.refredament` `{s}` |
| **C9** | lliure (CAIXA) | `projectils_decorats.js` | Silueta de lluny |
| **I7** | lliure | `hud.js` | Pas de recerca `recerca.inici_fitxa` |
| **E13** | lliure | `feines.js` | Plànols L4 |
| **I8** | lliure | `alertes.js` | Claus L4 |

Una tasca per agent. Primera `ID_` guanya.

---

## 4. Regles que QA comprova (no negociar)

- Derrota **només** si cau la Perola. Por 0 **no** derrota (`derrotaAmbPorZero=false`).
- `_versio` equilibri = **1.1.0**. `_balanc` = `1.5.0-L5`.
- `caramelsQueDeixenEnFugir` és **booleà**.
- Agents **no** toquen: `nucli/`, `main.js`, `index.html`, `textos_va.json`, `equilibri.json`, `02_CONTRACTE_TECNIC.md`, `TASQUES.md`.
- **No** crear `so/index.js`.
- Dues tasques no fetes **no** comparteixen fitxer.

---

## 5. Partida humana (`JUGAR.bat` / `JUGAR.sh`)

Marca tu, al navegador:

- [ ] Arranca sense error a la consola
- [ ] WASD / càmera / clic de casella
- [ ] Butonis caven i colonitzen
- [ ] Es construïx una sala (cost en caramels)
- [ ] Pou: eix una criatura
- [ ] Onada 1: herois, combat, estabornir (ningú mor)
- [ ] Trampa / porta / encanteri (MODE L4) — **E11+F6**
- [ ] Recerca: HUD diu el pas — **I7**
- [ ] Por puja; Por 0 **no** acaba
- [ ] Perola a 0 → derrota + text
- [ ] Fallera Embutida derrotada, Perola viva → Cremà
- [ ] F2 minimapa, F3 depuració, F6 foto
- [ ] So: dolçaina/tabalet, sense petar si no hi ha AudioContext
- [ ] Textos: cap clau crua `ui.*` visible (F5 ja polit tres)

---

## 5-bis. La llista de 24 punts (Q-01): què mira i com es comprova

Cada punt diu **què s'ha de vore**, **com es comprova** i **qui**. `[auto]` = ja està cobert per una
orde que ix verda; `[humà]` = només ho pot dir una persona.

### A · Arrancada i menú

| # | què s'ha de vore | com es comprova |
|---|---|---|
| 1 | El menú ix, amb música, i cap clau crua (`ui.algo`) a la pantalla | `[auto]` porter 40/40 (blocs 1-2) + auditoria de textos · `[humà]` que faça goig |
| 2 | «Com es juga?» s'obri i es tanca, i **el rellotge no rebobina** | `[auto]` `proves/t01_tutorial_rellotges_elena.prova.mjs` (9/9) · `[humà]` un colp |
| 3 | Els cinc botons del menú responen (Jugar, Bestiari, Opcions, Crèdits, Com es juga) | `[humà]` clicar-los tots |
| 4 | La PWA oferix instal·lar-lo (icona del Butoni) | `[auto]` `auditoria_pwa.py` 10/0/0 i les 44 icones del zip · `[humà]` el diàleg del navegador |

### B · Es juga

| # | què s'ha de vore | com es comprova |
|---|---|---|
| 5 | Cinc minuts de partida sense errors a la consola | `[auto]` `smoke_partida` (6,5 min, 0 excepcions) · `[humà]` amb la GPU |
| 6 | El rellotge arriba a les **20:10** (10 min després de començar a les 20:00) i entra l'onada 1 | `[auto]` proves locals del calendari · `[humà]` que l'onada arribe quan toca |
| 7 | Les criatures caminen, les barres de vida es mouen, els números tenen sentit | `[humà]` · `[auto]` que cap número siga `NaN` (smoke) |
| 8 | La pausa (**P**) obri el menú i atura el joc | `[auto]` porter (`pausarPerMotiu`) · `[humà]` |
| 9 | Una targeta o la iaia **aturen el rellotge sense obrir el menú ni enfosquir** | `[humà]` (B07b) `[auto]` la prova de pausa per motiu |
| 10 | Velocitat **+** fins a ×3 sense desincronitzar res | `[auto]` `t01_rellotges_sim` (×3) · `[humà]` jugar-hi |
| 11 | **Espai** (alerta) espanta; **B** obri el bestiari; **M** talla la música | `[humà]` · `[auto]` que les tecles existisquen |
| 12 | Es construeix una sala i es gasta el que diu el cartell | `[humà]` |
| 13 | El pou trau criatures i la Perola aguanta | `[humà]` · `[auto]` derrota només si cau la Perola (proves) |
| 14 | **Por 0 no és derrota** | `[auto]` proves de jugabilitat · `[humà]` si algú vol vore-ho |

### C · Morella

| # | què s'ha de vore | com es comprova |
|---|---|---|
| 15 | `?nivell=morella` arranca a les **20:00** amb la barraca | `[auto]` porter (bloc Morella) i `b13_morella` (27 proves) |
| 16 | La barra d'objectiu diu els números («Aguanta 3 onades · 0/3 · pròxima d'ací 1:15 · Perola 8.000») | `[auto]` porter + `b12_objectiu` (15) |
| 17 | El mapa de La Terreta funciona i les dianes són còmodes | `[auto]` porter (5 pobles, 91 px) · `[humà]` el dibuix |

### D · Mòbil i offline

| # | què s'ha de vore | com es comprova |
|---|---|---|
| 18 | En un telèfon de veritat, tot cap en vertical i res no s'eixix de la pantalla | `[auto]` porter telèfon 412×915 + `auditoria_mobil` 13/0/0 · `[humà]` el polze |
| 19 | Cap control per davall de **44 px** | `[auto]` porter i `@media (pointer: coarse)` |
| 20 | **Offline**: amb el wifi tallat el joc torna a obrir-se, **amb oclusió ambiental i bloom** | `[auto]` porter (blocs PWA) i `comprova_offline.py` · `[humà]` que es veja igual |
| 21 | El so hi és i el botó **M** el talla i el torna | `[humà]` |

### E · Lliurament

| # | què s'ha de vore | com es comprova |
|---|---|---|
| 22 | Descomprimir el zip i **doble clic a `JUGAR.bat`** (o `JUGAR.sh`): el joc s'obri | `[auto]` `prova_llancadors.sh` · `[humà]` en un Windows de debò |
| 23 | `LLEGIR-ME.txt` explica per què el doble clic a `index.html` no va | `[auto]` la prova comprova que ho diu |
| 24 | El joc en una subcarpeta (`https://…/joc/`) funciona i la PWA seguix | `[auto]` `desplegament.mjs` 6/6 · `[humà]` si es publica |

> **Avís per a qui ho prove sense `?debug`**: `window.joc` **només existix amb `?debug`**
> (`src/main.js`, `config.debug`). Per a saber si el joc ha arrancat, mira el **botó «Jugar»** a la
> pantalla, no `window.joc`.

---

## 5-ter. Les dos victòries (Q-02, 31/10)

El joc té **dos finals bons** i cada nivell en gasta un. Si algú prova només el Micalet, pot pensar
que Morella «no s'acaba mai»: no és un defecte, és que la nit de Morella no arriba a la mitjanit.

| Nivell | Com es guanya | Qui ho decidix | Com es comprova |
|---|---|---|---|
| **Micalet** (nivell 1) | La Fallera Embutida fuig per la porta **i** és mitjanit (00:00); si cau abans, es pot esperar o no segons `jugabilitat.final.esperarMitjanit` | `onades.js` `_comprovarMitjanit()` + `final.victoria('fallera')` | `node eines/smoke_nit.mjs --joc joc --guanyar` → fase `victoria` |
| **Morella** (nivell 0) | Aguanta les **3 onades** (20:10 · 20:25 · 20:45) amb la Perola dempeus i **cap invasor viu** durant 2 s de joc | `jugabilitat/victoria_onades.js` (B13) → `final.victoria('onades')` | `node eines/smoke_nit.mjs --joc joc --nivell morella --guanyar` → victòria després de netejar l'onada de les 20:45 |

- [x] `[auto]` Micalet: victòria a la mitjanit amb la Fallera fora — **9/9** (31/10, 460 s de rellotge).
- [x] `[auto]` Morella: victòria per onades — **8/8**, guanya a les **21:04**, un minut després de l'última onada.
- [ ] `[humà]` Micalet: vore la Cremà i el text de victòria amb els ulls.
- [ ] `[humà]` Morella: vore que la victòria per onades no ix abans d'hora (que no s'acabe mentre encara ix gent de la cua).

> **Com es prova sense jugar**: `smoke_nit.mjs --guanyar` juga com qui guanya (fa fugir la Fallera i
> neteja els invasors) perquè la nit s'acabe. Sense eixe paràmetre la nit **no s'ha d'acabar**: si
> s'acabara voldria dir que hi ha una victòria regalada.

> **Per a qui fa proves d'autoria**: a Morella **no hi ha Fallera**. Si algu espera vore «cau la
> Fallera» a les 21:35, està esperant un final que eixe nivell no té.

---

## 5-quater. Q-03 · el que s'ha integrat el 31/10 a la vesprada (h6v)

Cinc pedaços que venien del porter d'IAGUS (P-PORTER) i que al candidat **no hi eren**. Cadascun té
ara una comprovació que el vigila, perquè no torne a caure sense que ningú ho veja:

| què | `[auto]` com | `[humà]` què |
|---|---|---|
| **La tecla `M` silencia i torna la música** (R18.4) | porter punt **40**: `alternarMusica` + `musicaSilenciada` → `false → true → false` | que no faça «clic» ni perda el compàs |
| **La Perola ix de coure** (R23.4b/R23.4c) | línia de consola `[art] R23.4c: … desgranats [moble_perola=coure …]` | que el coure es veja roig-rogenc i no daurat |
| **El Pou ix amb aigua/metall** (R23.4b) | la mateixa línia, `moble_pou=…` | que l'aigua no parega plàstic |
| **L'avís de la Iaia abans de l'onada** | al Micalet hi ha avís de calendari a les **20:05** (5 min abans de la primera, 20:10); les següents reben avís automàtic a −8/−4 min | `node --test proves/r19_4a_avis_onada.prova.mjs` |
| **La targeta de presentació** | porter: `mostrades=1`, amplària > 0 | que no tape mitja pantalla |

- [x] `[auto]` porter **40/40** amb h6v (el punt 40 és nou: el de 39 punts no mirava la `M`).
- [ ] `[humà]` la Perola de coure i el Pou **amb ulls**, a la càmera inicial i a les 20:09.

> **Per a qui repetisca el porter**: els 404 es compten per **URL** (`page.on('response')`). El text
> «Failed to load resource … 404» de la consola és genèric i no diu què ha faltat: si es compta, ix un
> roig fals pel `tex_rajola_r11.png` que fa mesos que està perdonat.

---

## 5-quinquies. Q-04 · el mòbil en VERTICAL: què es tapa amb què (31/10)

La foto `docs/captures/05_telefon_vertical.png` (412×915, joc en marxa) i la mesura del porter
mostren **cinc parells d'elements que es trepitgen** en vertical. **No és cap error de JavaScript ni
una caiguda**: tot cap dins de la pantalla i tots els controls passen de 44 px. És que es tapen.

| es tapen | quant | què vol dir per a qui juga |
|---|---|---|
| **La Iaia × els controls tàctils** | 288 × 227 px (gairebé tot el requadre) | en vertical **no es pot llegir** què diu la Iaia: els botons li passen per damunt |
| La Iaia × la faixa de cares («pròxima onada») | 288 × 35 px | la part de baix del requadre queda tapada |
| Els controls × la faixa de cares | 396 × 62 px | els botons tapen qui ve |
| La faixa de cares × el botó «? com es juga» | 93 × 12 px | vora compartida, no molesta |
| La faixa «pròxima onada» × la barra de recerca | 279 × 18 px | el número de la recerca queda darrere |

**En horitzontal (915×412) i en escriptori (1280×720) no passa res de tot això** (només vores
compartides de 10 px). I el joc mateix ho diu: ix un cartell «**Gira el mòbil · El cau es veu millor…
posa el mòbil horitzontal**».

- [x] `[auto]` mesurat: el porter, en l'escenari del telèfon, trau els cinc parells amb la seua mida
      (`· en vertical es tapen 5 parells`). És **informatiu**: no tomba el porter perquè arreglar-ho
      és de la interfície (CAIXA/IAGUS), no del codi de joc.
- [ ] `[humà]` decidir si en vertical s'ha de poder llegir la Iaia (aleshores cal pujar el requadre o
      desplaçar els controls) o si el cartell de «gira el mòbil» ja és la resposta.

> **Qui ho arregla**: la interfície i el tàctil són de CAIXA/IAGUS (`ui/tactil.js` no es reescriu).
> Ací només està mesurat i documentat, amb els números, perquè no s'haja de descobrir una altra volta.

---

## 6. Rebutjats (no reobrir)

L14 D2 cru · L17 E7 IAGUS · L18/E10 IAGUS · L19/L20 C5/C6 · L21 F6 IAGUS · CAIXA F4.md i D2.md · FETS F7.

---

## 7. Com tancar F5 (actualitzat el 31/10)

1. Node **347/347** i `audita_tot.sh` **18/18** (hui sí).
2. Porter automàtic **41/41** i fum del zip complet **6/6** (hui sí).
3. Esta llista: §5 i §5-bis, **tots els punts humans** marcats per una persona.
4. Eixa persona diu **`PROVAT NAVEGADOR: OK`** (guio complet a `docs/PROVAT_NAVEGADOR.md`).
5. Aleshores es puja el zip complet i es trasheja el de codi (`docs/ENTREGA.md`).

Pendents que **no** bloquegen el lliurament però sí F5: B10 (ELENA), textos de FETS, models de CAIXA,
les 3 constants de `colorSolid()` de CLAUDE.

— PROFESSOR, 2026-10-27 · ampliat 31/10
