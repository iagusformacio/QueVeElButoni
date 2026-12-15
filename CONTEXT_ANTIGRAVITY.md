# CONTEXT COMPLET PER A ANTIGRAVITY — «Que ve el Butoni!»

Preparat per Claude el 15/12/2026. Llig-ho tot abans de tocar res. Després llig `README.md`, `ORDERS.md`, `PROGRESS.md`, `DECISIONS.md` i `INVENTARI.md`.

---

## 1. Què és el projecte

Paròdia valenciana de *Dungeon Keeper*. És la Nit de Tots Sants: tu eres el cau de monstres del folklore valencià (Butoni, Bubota, Quarantamaula, Bruixa…), i els xiquets venen a fer «truc o tracte» per robar-te els caramels.

**Regles de disseny que no es discutixen:**
- **Ningú mor ni rep colps.** Els monstres espanten amb el **BU**. Els xiquets tenen **valentia** en compte de vida: quan se'ls acaba, fugen i deixen el sac. La derrota és amable.
- **La Iaia Amparo** ho explica tot, una sola vegada, la primera vegada que apareix cada cosa.
- **Estètica:** rajola valenciana, nit, llums de torxa i **folklore real**, sense inventar llegendes.
- **Tot en valencià**: textos, codi, comentaris, commits i PRs.

**Campanya «La Terreta»:**
- Nivell de base: **Micalet** (València).
- Mapa per triar poble, en orde: **Morella**, **Peníscola** (Papa Luna), **Castelló** (Tombatossals) i **Vila-real** (Pasqualet i el Tirorí).

**Mecàniques clau:**
- Economia de **caramels**.
- **Sales** (Cau, Forn de Bunyols, Sac, Trinquet, Sala de Rondalles, Taller de Pirotècnia…) que atrauen monstres.
- **Recerca**, **encanteris** i la **mà**: agafar monstres i fer l'espardenyada amb el clic dret.
- **Onades** d'invasors. Preparació: 10 min abans de la 1a, 15 abans de la 2a, 20 abans de la 3a, i **mai més de 25**. Són minuts del rellotge del joc, que comença a les 20:00.
- **Papa Luna:** si l'espantes amb 13 BU, torna al tron. A Peníscola, els invasors que queden se'n van 90 s després de l'última onada, perquè el nivell sempre es puga acabar.
- **Tombatossals** només fa pirotècnia.

## 2. Tecnologia

- **Three.js r170**, dins de `joc/vendor/three/`, perquè funcione sense Internet. Mòduls ES amb importmap. **No hi ha pas de compilació.**
- Bus d'esdeveniments `EV.*` a `joc/src/nucli/contracte.js` i registre de serveis.
- Simulació a 20 Hz. Mapa de 48×48. Un minut de joc són 5 segons reals.
- PWA: `joc/sw.js` amb la constant **`VERSIO`** i `joc/precache.js`, generat amb `node joc/eines/genera_precache.mjs`.
- Recursos en WebP a `joc/recursos/` (uns 36 MB): retrats, Iaia, intro, música…
- **Música:** 5 trossos de la cançó del projecte, a `joc/recursos/so/musica/`:
  - `butoni_01_intro_joc.mp3`: intro.
  - `butoni_02_entre_nivells.mp3`: mapa.
  - `butoni_03_tornada_festa.mp3`: victòria.
  - `butoni_04_menu.mp3`: menú.
  - `butoni_05_stinger_curt.mp3`: efecte curt.

  Sonen només després del primer gest de l'usuari, perquè els navegadors bloquegen l'àudio automàtic. La resta de so és sintetitzat (`src/contingut/so/sintetitzador.js`).

## 3. Estructura

```
README.md  ORDERS.md  PROGRESS.md  DECISIONS.md  INVENTARI.md
JUGAR.bat / JUGAR.sh   → arranquen el joc (doble clic). Port 8123.
servidor.mjs           → servidor local (node servidor.mjs 8123)
netlify.toml           → publica la carpeta joc/
.github/workflows/proves.yml → proves a cada PR i push a main (NO TOCAR)
joc/
  index.html  main.js (src/)  sw.js  precache.js  manifest.webmanifest
  src/nucli/        contracte, context, bus, serveis   (propietat: PROFESSOR/ELENA)
  src/motor/        escena, càmera, intro (intro.js), render
  src/jugabilitat/  campanya, b14_final, b16, combat, economia, herois… (ELENA)
  src/art/          criatures, mobles, iaia, vinyetes_intro… (CAIXA)
  src/contingut/ui/ menús (menus.js), HUD, iaia.js, mapa_terreta.js, estils.css,
                    arranjament.css ← ES CARREGA L'ÚLTIM: arranja HUD i lletra
  src/contingut/so/ musica.js, sintetitzador.js
  src/contingut/mentora/ director del tutorial
  dades/            equilibri.json, nivell1.json (Micalet), nivells/*.json (campanya),
                    textos_va.json (TOTS els textos), bestiari.json, intro_*.json
  proves/           *.prova.mjs (node --test). Captures a proves/captures/
  eines/            genera_precache.mjs, simula_equilibri.mjs, smoke_nit.mjs,
                    diagnostic_peniscola.mjs, auditories .py
  mesures/          resultats de simulacions d'equilibri
  recursos/         WebP i MP3
```

## 4. Com es comprova

```
cd joc
node --test proves          # han de passar TOTES (574 el 15/12)
cd ..
node servidor.mjs 8123      # i obri http://127.0.0.1:8123/joc/index.html
```

- **Mai** obrir `index.html` amb doble clic: els mòduls no carreguen i es queda en «Carregant el cau…».
- **Memòria cau:** el joc guarda una còpia per a funcionar sense connexió. Si veus una versió vella (lletra serif, retrat de la Iaia trencat, «Au, a investigar» a la barra), esborra-la: F12 → Application → Clear site data. També pots usar un altre port o Ctrl+F5.
- Si canvies fitxers que van a la memòria cau, **puja `VERSIO` a `sw.js`**, regenera `precache.js` i actualitza les proves que comproven la versió (`so_fitxers.prova.mjs`, `t4_pwa_mobil.prova.mjs`).
- Playwright funciona per a captures en 1920×1080, 1600×800, 1280×720 i 412×915 (mòbil).

## 5. Com treballa l'equip

- **La persona** (propietària, compte de GitHub `iagusformacio`) només diu «continua» o «ronda» i no vol preguntes innecessàries. Decidix el to, el disseny i les coses irreversibles.
- **Claude** coordina: escriu `ORDERS.md`, crea issues, revisa PRs, resol conflictes i decidix què es fusiona.
- **Agents de LMArena** (es diuen «Arena»; abans també PROFESSOR, ELENA, CAIXA, FETS, IAGUS): fan les tasques grans en branques `arena/<id>-queveelbutoni`.
- **OpenCode** (model gratuït): tasques xicotetes i repetitives en branques `opencode/<tasca>`.
- **Antigravity (tu):** revisió completa jugant de veritat al navegador, i després arreglos en branques `antigravity/<tema>`.

**Flux GitHub** (repositori privat `iagusformacio/QueVeElButoni`, branca `main`):
1. Tasques = **issues**. Etiquetes: `lliure` (disponible) i `en-curs`.
2. Comenta «AGAFE <nom>». Si GitHub no et deixa («Resource not accessible by integration»), posa «AGAFE <nom>» al títol de la PR.
3. **Una branca per tasca**, a partir de `main` actualitzada (`git pull` abans de començar).
4. **Un sol push per tasca**, quan està acabada.
5. PR amb el títol «Tanca #N: …». La descripció diu què has canviat, quantes proves passen, què queda pendent i porta captures si és visual.
6. La CI (`proves.yml`) ha d'estar en verd. **Mai push directe a `main`**, mai forçar, mai reescriure historial, mai esborrar branques d'altres.

## 6. Regles que no es toquen

- **No toques `.github/`** ni crees workflows. GitHub Actions es va quedar sense minuts al novembre (repositori privat i pla gratuït).
- **No reescrigues `joc/src/contingut/ui/arranjament.css`:** és l'arranjament del HUD i de la lletra. Afig-hi regles xicotetes amb un comentari que diga què arreglen.
- **No pugues fitxers de més de 5 MB** ni zips. Els originals pesats van al Drive.
- **Drets:** només material CC0, CC-BY o CC-BY-SA, amb la font apuntada. Imatges generades: apunta l'eina a la PR.
- **Propietat de fitxers:** `nucli/`, `contracte.js`, `textos_va.json`, `main.js` i `index.html` són zones sensibles. Canvia-les només si cal, i explica-ho bé a la PR.
- Si dubtes de disseny, tria l'opció més senzilla i amable i anota-ho a la PR. No t'aturis.

## 7. Història: què ha passat i per què

- **Octubre i novembre:** es treballava amb **zips al Google Drive**, com `joc_mirall_COMPLET_h6x/h7b/h8.zip`. Es van perdre versions perquè uns agents trepitjaven el zip dels altres (la h6z es va haver de restaurar de la paperera). El 2/11 es va migrar a GitHub a partir de la **h8**.
- **Novembre:** el projecte germà *Documentales* va esgotar els minuts de GitHub Actions amb crons cada 5 i 10 minuts i renders de vídeo. El bloqueig era de tot el compte. Lliçó: res automàtic que gaste sense control.
- **13/11 a 12/12:** el Butoni va estar parat.
- **12/12:** van entrar unes 20 PRs en un dia:
  - els dibuixos restaurats (#1), el Papa Luna v2 (#6), les estreles (#4), els caramels robats (#5), el botó en apaisat (#7) i la música amb el primer gest (#8);
  - Castelló i Vila-real (B16, PR #24);
  - l'equilibri, el tutorial i la PWA (T2–T4, PR #23), i els finals i crèdits (T5, PR #26);
  - la retirada a Peníscola, els horaris de 10/15/20 minuts i els retrats pintats (la Bubota nova inclosa) a la fitxa «Ha arribat pel Pou».
- **Dos errors greus trobats per Claude el 12/12** (PR #27): el menú no veia la campanya (`crearContext` no copiava `dades.campanya`, així que el botó «Tria un poble» no eixia mai) i el botó «Jugar» no cridava la intro de les vinyetes amb la cançó. Lliçó: **les proves en verd no volen dir que el joc es puga jugar.** Cal jugar-lo de veritat.
- La persona va jugar una versió vella per culpa de la memòria cau del service worker. Els problemes que veia (lletra serif, retrat trencat, «sense música») eren d'eixa versió vella.

## 8. Estat a 15/12/2026

- **`main`:** jugable, amb els 5 nivells, la intro, la música, els finals i els crèdits. 574 proves de 574 i CI en verd. Últim commit: 12/12 a les 23:54 (#34).
- **PRs obertes:**
  - **#35** «Seguiment T3: captures del flux i ajustos mòbils». Té conflicte i cal fer rebase. Té feina útil.
  - **#22** i **#11**: obsoletes, perquè el que porten ja és a `main`. S'han de tancar sense fusionar.
- **Issues obertes:** #18 (T2, equilibri; parcialment fet). Les #2, #3, #4, #5, #7 i #8 **ja estan fetes**, però continuen obertes amb l'etiqueta `lliure`. No les repetisques.
- **Problemes coneguts sense arreglar:**
  1. **Mòbil 412×915:** a `arranjament.css`, `--tactil-alt` està fixat a 371px per a un tauler tàctil que no sempre es mostra. Sense tauler, el minimapa i la «pròxima onada» queden al mig de la pantalla, i la bafarada de la Iaia tapa els avisos.
  2. **Ordinador 1600×800:** la fila de botons de compra de baix es talla per la dreta.
  3. **Playtest complet (T1, #17):** ningú ha jugat encara un nivell sencer (construir, passar les tres onades i guanyar) en un navegador real. Els agents de LMArena només van arribar a l'inici de la partida.
  4. **Web de Netlify** (`queveelbutoni.netlify.app`): és privada i demana login. Ho decidix la persona.
  5. **Crèdits:** cal documentar l'autoria i els permisos de la cançó i de les il·lustracions.
  6. **Actualització:** el joc no s'actualitza sol quan hi ha versió nova; el service worker vell continua manant. Caldria avisar «Hi ha versió nova» o fer `skipWaiting` i recarregar.

## 9. La teua feina (Antigravity)

**Fase 1: revisió, sense canviar res.**
1. `git pull`, i després les proves.
2. Arranca el joc i **juga'l de veritat**:
   - Menú → intro (vinyetes i cançó) → Micalet: construir, passar les 3 onades i guanyar.
   - «Tria un poble» → Morella, Peníscola, Castelló i Vila-real: arrancar, guanyar i comprovar la pantalla final i les estreles al mapa.
   - Crèdits, Bestiari, Opcions i Com es juga.
   - Mides: 1920×1080, 1280×720 i 412×915.
3. Escriu **`REVISIO_ANTIGRAVITY.md`** a l'arrel, ordenat per gravetat:
   - **Crític:** errors que trenquen el joc.
   - **Alt:** coses que es tapen o no es veuen, textos tallats.
   - **Mitjà:** so i música, coses confuses per a un jugador nou, equilibri (massa fàcil o massa difícil).
   - **Baix:** codi mort, duplicats, proves que no proven res.

   Per a cada punt: on passa, captura i com ho arreglaries.
4. Digues què fer amb les PR #35, #22 i #11.

**Fase 2: arreglos**, només després de l'informe.
- Una branca i una PR per tema (`antigravity/<tema>`), amb proves i captures abans i després.
- Comença pels problemes coneguts 1, 2 i 6 de la secció 8.
- Converteix cada punt de l'informe que no arregles en una issue (o en una llista a l'informe), perquè l'agafen els agents de LMArena o OpenCode.

Quan acabes, avisa a la persona amb un resum de cinc línies: què has trobat, què has arreglat i què queda.
