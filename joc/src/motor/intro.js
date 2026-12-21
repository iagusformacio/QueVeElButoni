/**
 * intro.js — V-13 · el reproductor de la introducció (acte 1 pintat + descens 3D).
 * --------------------------------------------------------------------------------
 * Què fa, i per què així:
 *
 *   1. **L'acte 1 són vinyetes pintades**, no vídeo: huit PNG del zip de recursos
 *      (`recursos/intro/`), cadascun amb el seu moviment lent de càmera
 *      (*Ken Burns*: zoom + desplaçament), creuament de 0,7 s, gra de pel·lícula,
 *      partícules d'espurna i subtítol. Cost de GPU: **zero** (tot és DOM i CSS),
 *      així que la intro també es veu bé en un mòbil fluix.
 *   2. **El rellotge és el del motor** (`actualitzar(dt)`), no `Date.now` ni
 *      l'àudio. Per això es pot pausar, reprendre i saltar sense dependre que el
 *      navegador haja desbloquejat el so (era el punt 4 del handoff d'ELENA).
 *   3. **L'acte 2 és un descens de càmera 3D provisional** (el definitiu depén de
 *      les animacions de CAIXA i del model de la Iaia). Va amb `cameraCtl`
 *      bloquejada, així que el jugador no pot moure res mentres dura.
 *   4. **El handoff és una sola rutina idempotent**: final normal i salt acaben
 *      al mateix lloc (`acabar()`): lleva la càmera al punt inicial, mostra el
 *      HUD i crida `ctx.iniciarPartida()` **una vegada**. Saltar la intro **no**
 *      és saltar el tutorial: no es toca `contingut.tutorial.saltat` ni es crida
 *      `tutorial.saltar()` (ordena ELENA; el tutorial arranca sol amb JOC_INICI).
 *   5. **Res d'events vells**: un segon Escape, un clic tardà o un `visibilitychange`
 *      quan ja s'ha acabat no fan res (`acabat` curt-circuita tot).
 *
 * El guió (imatges, durades, textos i pistes de so) viu a `dades/intro_plans.json`
 * perquè FETS/ELENA el canvien sense tocar este fitxer. Si el JSON no es pot
 * llegir (per exemple en obrir amb `file://`), s'usa el guió incrustat de baix.
 *
 * Es pot engegar a mà (`motor.intro().reproduir()`) o amb `?intro` a la URL.
 */

import { EV } from '../nucli/contracte.js';

/** Durada del creuament entre vinyetes (s). */
const CREUAMENT = 0.7;
/** Durada de la fosa a negre abans del handoff (s). */
const FOSA_FINAL = 0.45;
/** Espurnes de l'acte 1 (DOM, no partícules de WebGL). */
const ESPURNES = 22;

/**
 * Guió de reserva: el mateix que `dades/intro_plans.json`, per si el fetch
 * falla. Es manté curt a posta: el bo és el JSON.
 */
const GUIÓ_RESERVA = Object.freeze({
  acte1: {
    plans: [
      { id: 'micalet_nit', imatge: 'intro_lluna', durada: 8, text: 'València, la nit de Tots Sants.', zoom: 1.12, pan: [0.03, -0.02] },
      { id: 'ciutat', imatge: 'intro_1', durada: 8, text: 'El Micalet vigila la ciutat com un avi golut.', zoom: 1.08, pan: [-0.02, 0.02] },
      { id: 'xiquets', imatge: 'intro_2', durada: 9, text: 'Els xiquets ja van pels carrers amb les bosses buides.', zoom: 1.14, pan: [0.04, 0] },
      { id: 'porta', imatge: 'intro_7', durada: 8, text: 'Diuen que davall del Micalet hi ha un cau…', zoom: 1.1, pan: [0, 0.03] },
      { id: 'cau', imatge: 'intro_3', durada: 8, text: 'I al cau hi viuen uns monstres xicotets i molt treballadors.', zoom: 1.12, pan: [-0.03, -0.01] },
      { id: 'iaia', imatge: 'intro_5', durada: 9, text: 'La Iaia Amparo ho sap tot d\'ells: «Bona nit, monstret…»', zoom: 1.16, pan: [0.02, 0.02] },
      { id: 'perola', imatge: 'intro_4', durada: 8, text: 'La Perola bull i els caramels brillen com estreles.', zoom: 1.13, pan: [-0.02, 0.03] },
      { id: 'butonis', imatge: 'intro_8', durada: 8, text: 'Ara ve el Butoni. I enguany… juga tu.', zoom: 1.1, pan: [0, -0.03] },
    ],
  },
  acte2: { actiu: true, durada: 11, altura_inicial: 78, fov_inicial: 62, fov_final: 48, sacseig: 0.35 },
  salt: { tecles: ['Escape', 'Enter', 'Space'], boto: 'Saltar la intro ▸' },
});

/** URL d'una imatge de la intro (`joc/recursos/intro/<nom>.png`). */
function urlImatge(nom) {
  return new URL(`../../recursos/intro/${nom}.webp`, import.meta.url).href;
}

/**
 * @param {object} ctx
 * @param {object} [opcions]
 * @param {object} [opcions.escenaCtl] per a penjar-hi el DOM
 * @param {object} [opcions.cameraCtl] per al descens 3D i el retorn
 * @returns {object} controlador de la intro
 */
export function crearIntro(ctx, { escenaCtl = null, cameraCtl = null } = {}) {
  /* ───────────────────────────── estat ───────────────────────────── */

  /** @type {'inactiva'|'reproduint'|'pausada'|'acabada'} */
  let estat = 'inactiva';
  let guio = GUIÓ_RESERVA;
  let plans = guio.acte1.plans;
  let t = 0;              // segons de reproducció (rellotge del motor)
  let plaActiu = -1;
  let acabat = false;     // el handoff ja s'ha fet (idempotència)
  let delegarInici = false; // si true, el caller gestiona iniciarPartida() en rebre INTRO_ACABADA
  let engegades = 0;      // voltes de `iniciarPartida()` fetes per la intro
  let salts = 0;
  let fosa = 0;           // 0..1 opacitat de la fosa final
  let fase = 'acte1';     // 'acte1' | 'acte2' | 'fosa'
  let tActe2 = 0;
  let cam0 = null;        // posició/mirada inicial per a tornar-hi
  let aturat = false;     // `destruir()` ja ha passat

  /** Nodes del DOM (es creen en `muntar()`). */
  let dom = null;
  /** @type {Array<object>} espurnes amb la seua òrbita */
  const espurnes = [];

  /* ───────────────────────────── el guió ───────────────────────────── */

  /**
   * Llig `dades/intro_plans.json` i valida el mínim. Si no pot, deixa el de
   * reserva. No llança mai: la intro no ha de tombar el joc.
   * @returns {Promise<void>}
   */
  async function carregarGuio() {
    try {
      const url = new URL('../../dades/intro_plans.json', import.meta.url).href;
      const r = await fetch(url, { cache: 'no-cache' });
      if (!r.ok) return;
      const d = await r.json();
      const llistes = d?.acte1?.plans;
      if (!Array.isArray(llistes) || llistes.length === 0) return;
      const nets = llistes
        .filter((p) => p && typeof p.imatge === 'string')
        .map((p) => ({
          id: String(p.id ?? p.imatge),
          imatge: p.imatge,
          durada: Number.isFinite(p.durada) && p.durada > 0.5 ? p.durada : 7,
          text: typeof p.text === 'string' ? p.text : '',
          veu: p.veu ?? null,
          so: p.so ?? null,
          zoom: Number.isFinite(p.zoom) ? p.zoom : 1.1,
          pan: Array.isArray(p.pan) ? [Number(p.pan[0]) || 0, Number(p.pan[1]) || 0] : [0, 0],
        }));
      if (!nets.length) return;
      // La durada d'un pla mai passa de 12 s (les veus de la TTS duren ≤ 12 s).
      for (const p of nets) p.durada = Math.min(12, p.durada);
      guio = { ...GUIÓ_RESERVA, ...d, acte1: { ...d.acte1, plans: nets } };
      plans = nets;
    } catch {
      /* es queda el de reserva */
    }
  }

  /** Promesa de càrrega del guió (es llança en crear el mòdul). */
  const carregaGuio = carregarGuio();

  /* ───────────────────────────── DOM ───────────────────────────── */

  const CSS_ID = 'intro_v13_estils';
  const CSS = `
  #intro_v13{position:fixed;inset:0;z-index:9999;background:#07040b;overflow:hidden;
    cursor:default;user-select:none;touch-action:none;font-family:'Trebuchet MS',system-ui,sans-serif}
  #intro_v13 .iv-pla{position:absolute;inset:-6%;opacity:0;transition:opacity ${CREUAMENT}s ease;
    will-change:transform,opacity;transform-origin:50% 50%}
  #intro_v13 .iv-pla img{width:100%;height:100%;object-fit:cover;display:block;
    filter:saturate(1.04) contrast(1.03)}
  #intro_v13 .iv-pla.viu{opacity:1}
  #intro_v13 .iv-gra{position:absolute;inset:0;pointer-events:none;opacity:.5;mix-blend-mode:overlay;
    background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3'/><feColorMatrix type='saturate' values='0'/></filter><rect width='160' height='160' filter='url(%23n)' opacity='0.55'/></svg>");
    animation:iv-gra 0.9s steps(3) infinite}
  @keyframes iv-gra{0%{transform:translate3d(0,0,0)}33%{transform:translate3d(-2%,1%,0)}66%{transform:translate3d(1%,-2%,0)}100%{transform:translate3d(0,0,0)}}
  #intro_v13 .iv-vinyeta{position:absolute;inset:0;pointer-events:none;
    background:radial-gradient(ellipse at 50% 46%,rgba(0,0,0,0) 42%,rgba(0,0,0,.62) 100%)}
  #intro_v13 .iv-espr{position:absolute;inset:0;pointer-events:none;overflow:hidden}
  #intro_v13 .iv-espr i{position:absolute;display:block;border-radius:50%;
    background:radial-gradient(circle,rgba(255,196,110,.95),rgba(255,140,40,0) 70%);
    filter:blur(.4px);will-change:transform,opacity}
  #intro_v13 .iv-barres{position:absolute;left:0;right:0;height:7.5%;background:#000;pointer-events:none}
  #intro_v13 .iv-barra-a{top:0;box-shadow:0 2px 18px rgba(0,0,0,.9)}
  #intro_v13 .iv-barra-b{bottom:0;box-shadow:0 -2px 18px rgba(0,0,0,.9)}
  #intro_v13 .iv-sub{position:absolute;left:0;right:0;bottom:9.5%;text-align:center;padding:0 8%;
    color:#f6e7cf;font-size:clamp(16px,2.1vw,26px);line-height:1.35;
    text-shadow:0 2px 10px #000,0 0 26px rgba(255,170,90,.35);pointer-events:none}
  #intro_v13 .iv-nom{position:absolute;left:50%;transform:translateX(-50%);bottom:4.6%;
    color:#a98fd0;letter-spacing:.28em;font-size:clamp(9px,1vw,12px);text-transform:uppercase;
    opacity:.75;pointer-events:none}
  #intro_v13 .iv-saltar{position:absolute;right:18px;top:calc(7.5% + 14px);z-index:3;
    background:rgba(20,12,28,.72);color:#e8d9ff;border:1px solid rgba(190,150,255,.55);
    border-radius:999px;padding:9px 16px;font:600 13px/1 'Trebuchet MS',system-ui,sans-serif;
    letter-spacing:.06em;cursor:pointer;backdrop-filter:blur(3px)}
  #intro_v13 .iv-saltar:hover{background:rgba(58,32,80,.9);border-color:#ffb060;color:#fff}
  @media (pointer:coarse){#intro_v13 .iv-saltar{min-width:44px;min-height:44px}}
  #intro_v13 .iv-barrabuida{position:absolute;left:0;bottom:0;height:3px;width:100%;background:rgba(255,255,255,.08)}
  #intro_v13 .iv-progres{height:100%;width:0;background:linear-gradient(90deg,#ffb060,#ff7a45);box-shadow:0 0 10px #ff9a55}
  /* Damunt de tot (la barra del joc és a 100 i les pantalles del contingut a 80):
     la intro tapa el menú mentres dura i no deixa clicar res de davall. */
  /* Acte 2: mentres es baixa, una capa de terra/foscor tapa el mapa (si no, es
     voría tot el cau des de dalt i es pixaria la sorpresa del joc). */
  #intro_v13 .iv-terra{position:absolute;inset:0;pointer-events:none;opacity:0;z-index:2;
    transition:opacity .25s linear;
    background:radial-gradient(circle at 50% 58%, rgba(28,12,38,.992) 0%, rgba(12,6,18,.996) 62%, #07040b 100%)}
  #intro_v13 .iv-terra.viu{opacity:1}
  /* Acte 2 · «dos ulls daurats s'obrin» (guió aprovat, punt 2). És CSS pur: no
     espera les animacions de CAIXA i es pot traure amb acte2.ulls: false. */
  #intro_v13 .iv-ulls{position:absolute;left:50%;top:52%;transform:translate(-50%,-50%);
    display:flex;gap:clamp(26px,4.5vw,64px);opacity:0;pointer-events:none;z-index:3;
    filter:drop-shadow(0 0 24px rgba(255,170,60,.75))}
  #intro_v13 .iv-ulls i{display:block;width:clamp(26px,4vw,54px);height:clamp(12px,1.7vw,22px);
    border-radius:60% 60% 55% 55%/100% 100% 60% 60%;
    background:radial-gradient(ellipse at 50% 38%,#fff3c4 0%,#ffc247 38%,#ff8a1e 72%,#7a3a00 100%);
    box-shadow:0 0 18px 6px rgba(255,150,40,.55), inset 0 -2px 6px rgba(80,20,0,.7)}
  #intro_v13 .iv-ulls i:nth-child(2){transform:translateY(6%) rotate(-4deg)}
  #intro_v13 .iv-ulls i:nth-child(1){transform:rotate(5deg)}
  #intro_v13 .iv-fosa{position:absolute;inset:0;background:#000;opacity:0;pointer-events:none;z-index:4}
  #intro_v13.iv-fosa-activa .iv-fosa{transition:opacity ${FOSA_FINAL}s linear}
  /* Mentres dura la intro, la interfície del contingut no es veu (ni el menú ni
     el HUD, que ix en el handoff). No editem els seus fitxers: només una classe
     a <html> mentres el reproductor viu. */
  html.intro-v13-activa #ui{visibility:hidden !important}
  `;

  /** Crea el DOM de la intro (una sola vegada). */
  function muntar() {
    if (dom || aturat) return dom;
    if (!document.getElementById(CSS_ID)) {
      const st = document.createElement('style');
      st.id = CSS_ID;
      st.textContent = CSS;
      document.head?.appendChild?.(st);
    }

    const arrel = document.createElement('div');
    arrel.id = 'intro_v13';
    arrel.setAttribute?.('role', 'dialog');
    arrel.setAttribute?.('aria-label', 'Introducció');

    const capes = document.createElement('div');
    capes.className = 'iv-capes';
    arrel.appendChild(capes);

    const espr = document.createElement('div');
    espr.className = 'iv-espr';
    arrel.appendChild(espr);

    const gra = document.createElement('div');
    gra.className = 'iv-gra';
    arrel.appendChild(gra);
    const vinyeta = document.createElement('div');
    vinyeta.className = 'iv-vinyeta';
    arrel.appendChild(vinyeta);

    const barraA = document.createElement('div');
    barraA.className = 'iv-barres iv-barra-a';
    const barraB = document.createElement('div');
    barraB.className = 'iv-barres iv-barra-b';
    arrel.appendChild(barraA);
    arrel.appendChild(barraB);

    const sub = document.createElement('div');
    sub.className = 'iv-sub';
    arrel.appendChild(sub);
    const nom = document.createElement('div');
    nom.className = 'iv-nom';
    arrel.appendChild(nom);

    const boto = document.createElement('button');
    boto.className = 'iv-saltar';
    boto.type = 'button';
    boto.textContent = guio?.salt?.boto ?? 'Saltar la intro ▸';
    arrel.appendChild(boto);

    const barra = document.createElement('div');
    barra.className = 'iv-barrabuida';
    const prog = document.createElement('div');
    prog.className = 'iv-progres';
    barra.appendChild(prog);
    arrel.appendChild(barra);

    const terra = document.createElement('div');
    terra.className = 'iv-terra';
    arrel.appendChild(terra);

    const ulls = document.createElement('div');
    ulls.className = 'iv-ulls';
    ulls.appendChild(document.createElement('i'));
    ulls.appendChild(document.createElement('i'));
    arrel.appendChild(ulls);

    const fosaDiv = document.createElement('div');
    fosaDiv.className = 'iv-fosa';
    arrel.appendChild(fosaDiv);

    // Espurnes: òrbita pròpia, sense dependre de WebGL.
    for (let i = 0; i < ESPURNES; i += 1) {
      const e = document.createElement('i');
      const mida = 2 + Math.random() * 5;
      e.style.width = `${mida}px`;
      e.style.height = `${mida}px`;
      espr.appendChild(e);
      espurnes.push({
        el: e,
        x: Math.random(),
        y: 0.3 + Math.random() * 0.75,
        v: 0.008 + Math.random() * 0.02,
        f: 0.3 + Math.random() * 1.4,
        a: 0.18 + Math.random() * 0.22,
      });
    }

    // Sempre a `body`, no a `#escena`: així no queda dins del context d'apilament
    // del llenç i cap capa del contingut el pot tapar.
    (document.body ?? escenaCtl?.contenidor)?.appendChild?.(arrel);
    document.documentElement?.classList?.add?.('intro-v13-activa');

    dom = { arrel, capes, sub, nom, boto, prog, fosa: fosaDiv, barrera: barra, terra, ulls };
    escenificarPla(0, true);
    return dom;
  }

  /* ─────────────────────── capes d'imatge per pla ─────────────────────── */

  /**
   * Crea (si cal) la capa d'un pla i la marca com a viva; les altres s'apaguen.
   * @param {number} i índex del pla
   * @param {boolean} [inicial] sense creuament
   */
  function escenificarPla(i, inicial = false) {
    if (!dom || i < 0 || i >= plans.length) return;
    const p = plans[i];
    let capa = dom.capes.children?.[i];
    if (!capa) {
      capa = document.createElement('div');
      capa.className = 'iv-pla';
      const img = document.createElement('img');
      img.alt = '';
      img.decoding = 'async';
      img.src = urlImatge(p.imatge);
      capa.appendChild(img);
      dom.capes.appendChild(capa);
    }
    if (inicial) capa.style.transition = 'none';
    for (let k = 0; k < dom.capes.children.length; k += 1) {
      dom.capes.children[k].classList?.[k === i ? 'add' : 'remove']?.('viu');
    }
    if (inicial) {
      // Força un reflow i torna a deixar el creuament normal.
      void capa.offsetWidth;
      capa.style.transition = '';
    }
    plaActiu = i;
    if (dom.sub) dom.sub.textContent = p.text ?? '';
    if (dom.nom) dom.nom.textContent = '';
  }

  /* ───────────────────────────── bucle ───────────────────────────── */

  /**
   * @param {number} dt segons (el mateix que rep el motor)
   */
  function actualitzar(dt) {
    if (aturat || estat !== 'reproduint') return;
    const d = Math.min(0.1, Math.max(0, dt || 0));
    t += d;

    if (fase === 'acte1') actualitzarActe1(d);
    else if (fase === 'acte2') actualitzarActe2(d);
    else if (fase === 'fosa') actualitzarFosa(d);
  }

  function actualitzarActe1(d) {
    // Quin pla toca?
    let acumulat = 0;
    let i = plans.length - 1;
    let dins = 0;
    for (let k = 0; k < plans.length; k += 1) {
      const dur = plans[k].durada;
      if (t < acumulat + dur) {
        i = k;
        dins = t - acumulat;
        break;
      }
      acumulat += dur;
    }
    if (i !== plaActiu) {
      escenificarPla(i, false);
      const p = plans[i];
      if (p?.so) ctx?.bus?.emit?.(EV.SO, { nom: p.so, volum: 0.55 });
      if (p?.veu) ctx?.bus?.emit?.(EV.SO, { nom: `veu_${p.veu}`, volum: 0.95 });
    }

    const p = plans[i] ?? plans[0];
    const k = Math.max(0, Math.min(1, dins / Math.max(0.001, p.durada)));
    const capa = dom?.capes?.children?.[i];
    if (capa) {
      // Ken Burns: zoom progressiu i un desplaçament suau en la direcció del pla.
      const zoom = 1 + (p.zoom - 1) * k;
      const px = (p.pan?.[0] ?? 0) * k * 100;
      const py = (p.pan?.[1] ?? 0) * k * 100;
      capa.style.transform = `scale(${zoom.toFixed(4)}) translate(${px.toFixed(2)}%, ${py.toFixed(2)}%)`;
    }
    if (dom?.sub) dom.sub.style.opacity = String(k < 0.08 ? k / 0.08 : k > 0.9 ? (1 - k) / 0.1 : 1);

    // Espurnes: cada una puja i es mou en sinusoide.
    if (dom) {
      for (const e of espurnes) {
        e.y -= e.v * d;
        if (e.y < 0.12) {
          e.y = 1.02;
          e.x = Math.random();
        }
        const x = e.x + Math.sin(t * e.f + e.y * 6) * 0.012;
        e.el.style.transform = `translate(${(x * 100).toFixed(2)}vw, ${(e.y * 100).toFixed(2)}vh)`;
        e.el.style.opacity = String(e.a * (0.35 + 0.65 * Math.sin(t * e.f * 2 + e.x * 10) ** 2));
      }
    }

    // Progrés de tota la intro (acte 1 + acte 2).
    const total1 = plans.reduce((s, x) => s + x.durada, 0);
    const total2 = guio.acte2?.actiu === false ? 0 : (guio.acte2?.durada ?? 0);
    const total = total1 + total2;
    if (dom?.prog) dom.prog.style.width = `${Math.min(100, (t / Math.max(1, total)) * 100).toFixed(2)}%`;

    if (t >= total1) {
      if (guio.acte2?.actiu === false) acabar('fi');
      else comencarActe2();
    }
  }

  /* ───────────────────── acte 2 (descens 3D) ───────────────────── */

  function comencarActe2() {
    fase = 'acte2';
    tActe2 = 0;
    if (dom?.sub) dom.sub.textContent = guio.acte2?.text ?? '';
    // S'amaga la vinyeta pintada perquè el que es veja siga el motor 3D.
    if (dom?.capes) dom.capes.style.opacity = '0';
    if (dom?.arrel) dom.arrel.style.background = 'transparent';
    dom?.terra?.classList?.add?.('viu');
    guardarCameraInicial();
    cameraCtl?.bloquejar?.(true);
    ctx?.bus?.emit?.(EV.SO, { nom: 'intro_descens', volum: 0.6 });
  }

  /** Guarda on ha de tornar la càmera en acabar (punt inicial de la partida). */
  function guardarCameraInicial() {
    if (cam0) return;
    const desti = cameraCtl?.desti;
    const cam = cameraCtl?.camera ?? escenaCtl?.cameraRef?.three;
    cam0 = {
      x: Number(desti?.x) || (ctx?.mapa?.amplada ?? 48) / 2,
      z: Number(desti?.z) || (ctx?.mapa?.alcada ?? 48) / 2,
      camX: cam?.position?.x ?? 0,
      camY: cam?.position?.y ?? 20,
      camZ: cam?.position?.z ?? 20,
    };
  }

  function actualitzarActe2(d) {
    tActe2 += d;
    const dur = Math.max(1, guio.acte2?.durada ?? 11);
    const k = Math.min(1, tActe2 / dur);
    // Eixida suau (smoothstep) i una mica d'acceleració al final, com un descens.
    const s = k * k * (3 - 2 * k);
    const altIni = guio.acte2?.altura_inicial ?? 78;
    const alt = altIni * (1 - s) + 0.001;
    const fovIni = guio.acte2?.fov_inicial ?? 62;
    const fovFi = guio.acte2?.fov_final ?? 48;
    if (cameraCtl?.posarFov) cameraCtl.posarFov(fovIni + (fovFi - fovIni) * s);
    if (cameraCtl?.mirarDesDe && cam0) {
      const volta = s * Math.PI * 0.6;
      cameraCtl.mirarDesDe(
        cam0.x + Math.sin(volta) * alt * 0.22,
        alt,
        cam0.z + Math.cos(volta) * alt * 0.22,
        cam0.x,
        0,
        cam0.z,
      );
    }
    if (s > 0.82 && !actualitzarActe2._sacseig) {
      actualitzarActe2._sacseig = true;
      cameraCtl?.sacsejar?.(guio.acte2?.sacseig ?? 0.35, 0.6);
    }
    if (dom?.terra) {
      // De 1 a 0 en el tram final: la terra s'obri i apareix el cau.
      const clar = s < 0.55 ? 1 : Math.max(0, 1 - (s - 0.55) / 0.4);
      dom.terra.classList?.toggle?.('viu', clar > 0.02);
      dom.terra.style.opacity = String(clar.toFixed(3));
    }
    if (dom?.ulls && guio.acte2?.ulls !== false) {
      // S'obrin a poc a poc a partir del 45 % (quan ja s'ha vist que és fosc),
      // parpellegen una volta i es queden mirant.
      const obri = s < 0.45 ? 0 : Math.min(1, (s - 0.45) / 0.14);
      const parpel = s > 0.8 && s < 0.86 ? 0.25 : 1;
      dom.ulls.style.opacity = String((obri * parpel).toFixed(3));
    }
    if (dom?.prog) {
      const total1 = plans.reduce((a, x) => a + x.durada, 0);
      dom.prog.style.width = `${Math.min(100, ((total1 + tActe2) / (total1 + dur)) * 100).toFixed(2)}%`;
    }
    if (k >= 1) comencarFosa();
  }

  function comencarFosa() {
    fase = 'fosa';
    fosa = 0;
    if (dom?.arrel) dom.arrel.classList?.add?.('iv-fosa-activa');
    if (dom?.fosa) dom.fosa.style.opacity = '1';
    ctx?.bus?.emit?.(EV.SO, { nom: 'intro_fosa', volum: 0.5 });
  }

  function actualitzarFosa(d) {
    fosa = Math.min(1, fosa + d / FOSA_FINAL);
    if (fosa >= 1) acabar('acte2');
  }

  /* ───────────────────── handoff (una sola vegada) ───────────────────── */

  /**
   * Final normal, salt o error: tots els camins passen per ací, i només el
   * primer fa res. Deixa la càmera al punt inicial, lleva el DOM i engega la
   * partida (una vegada) si encara estàvem al menú.
   *
   * @param {string} motiu 'acte2' | 'salt' | 'fora'
   */
  function acabar(motiu) {
    if (acabat) return;
    acabat = true;
    estat = 'acabada';
    fase = 'fi';

    try {
      cameraCtl?.bloquejar?.(false);
      cameraCtl?.posarFov?.(guio.acte2?.fov_final ?? 48);
      guardarCameraInicial();
      if (cam0) cameraCtl?.anarA?.(cam0.x, cam0.z, false);
      cameraCtl?.zoomACaselles?.(13);
    } catch { /* la càmera no ha d'impedir acabar */ }

    if (delegarInici) {
      // Emetem INTRO_ACABADA abans de retirar #intro_v13 perquè el caller
      // puga muntar la cortina #carregant (z-index: 10000) sense cap flaix.
      ctx?.bus?.emit?.(EV.INTRO_ACABADA, { motiu });
      if (dom?.arrel) dom.arrel.remove?.();
      if (typeof document !== 'undefined') document.documentElement?.classList?.remove?.('intro-v13-activa');
      dom = null;
      treureEscoltadors();
      return;
    }

    const teDom = typeof document !== 'undefined' && !!document.body && !ctx?.config?.prova;
    let cortina = null;
    if (teDom && !document.getElementById('carregant')) {
      cortina = document.createElement('div');
      cortina.id = 'carregant';
      cortina.style.zIndex = '10000';
      cortina.innerHTML = '<div class="carregant-caixa"><div class="carregant-escut">'
        + '<div class="carregant-anell" aria-hidden="true"></div>'
        + '<img src="./recursos/icones/pwa_icona_192.png" alt="" class="carregant-icona" width="84" height="84">'
        + '</div><p class="carregant-sub" id="carregant-text">Preparant el cau…</p></div>';
      document.body.appendChild(cortina);
    }

    if (dom?.arrel) dom.arrel.remove?.();
    if (typeof document !== 'undefined') document.documentElement?.classList?.remove?.('intro-v13-activa');
    dom = null;

    // El tutorial NO es toca: si la persona el tenia saltat, seguirà saltat.
    // `estat.nivell.fase` és la font de veritat del nucli (FASE.MENU = 'menu').
    const faseNucli = ctx?.estat?.nivell?.fase ?? ctx?.estat?.fase ?? null;
    const jaComencat = !!faseNucli && faseNucli !== 'menu' && faseNucli !== 'MENU';
    if (!jaComencat && typeof ctx?.iniciarPartida === 'function') {
      try {
        ctx.iniciarPartida();
        engegades += 1;
      } catch { /* si el nucli el refusa, la intro ja ha fet la seua faena */ }
    }
    ctx?.bus?.emit?.(EV.INTRO_ACABADA, { motiu });
    treureEscoltadors();

    if (cortina) {
      const preescalfar = ctx?.serveis?.obtenir?.('motor')?.preescalfarPartida;
      const tancar = () => {
        cortina.classList.add('eixint');
        setTimeout(() => cortina.remove(), 220);
      };
      if (typeof preescalfar === 'function') {
        Promise.resolve(preescalfar()).then(tancar, tancar);
      } else {
        setTimeout(tancar, 80);
      }
    }
  }

  /* ───────────────────── saltar / pausar / reprendre ───────────────────── */

  /**
   * Salta la intro (idempotent). No salta el tutorial.
   * @param {string} [motiu]
   */
  function saltar(motiu = 'salt') {
    if (acabat) return false;
    salts += 1;
    ctx?.bus?.emit?.(EV.SO, { nom: 'intro_salt', volum: 0.5 });
    acabar(motiu);
    return true;
  }

  function pausar() {
    if (estat !== 'reproduint') return false;
    estat = 'pausada';
    return true;
  }

  function reprendre() {
    if (estat !== 'pausada' || acabat) return false;
    estat = 'reproduint';
    return true;
  }

  /* ───────────────────── escoltadors ───────────────────── */

  function enTecla(ev) {
    if (acabat) return;
    const tecles = guio?.salt?.tecles ?? ['Escape', 'Enter', 'Space'];
    if (tecles.includes(ev.code)) {
      ev.preventDefault?.();
      saltar('salt');
    }
  }

  function enClic(ev) {
    if (acabat) return;
    // Un clic damunt la intro (fora del botó) també la salta: és el que fa
    // qualsevol intro de 1999 i evita que la persona es quede encallada.
    if (ev.target?.closest?.('.iv-saltar')) return;
    saltar('salt');
  }

  function enVisibilitat() {
    if (acabat) return;
    if (document.hidden) pausar();
    else reprendre();
  }

  const teclesEscoltades = { key: false, clic: false, vis: false };

  function posarEscoltadors() {
    if (!teclesEscoltades.key) {
      window.addEventListener?.('keydown', enTecla);
      teclesEscoltades.key = true;
    }
    if (!teclesEscoltades.clic && dom?.arrel) {
      dom.arrel.addEventListener?.('pointerdown', enClic);
      dom.boto?.addEventListener?.('click', (ev) => {
        ev.preventDefault?.();
        ev.stopPropagation?.();
        saltar('salt');
      });
      teclesEscoltades.clic = true;
    }
    if (!teclesEscoltades.vis) {
      document.addEventListener?.('visibilitychange', enVisibilitat);
      teclesEscoltades.vis = true;
    }
  }

  function treureEscoltadors() {
    if (teclesEscoltades.key) window.removeEventListener?.('keydown', enTecla);
    if (teclesEscoltades.vis) document.removeEventListener?.('visibilitychange', enVisibilitat);
    teclesEscoltades.key = false;
    teclesEscoltades.vis = false;
    teclesEscoltades.clic = false;
  }

  /* ───────────────────────────── api ───────────────────────────── */

  /**
   * Engega la intro des del principi. Si ja s'ha acabat, no fa res.
   * @returns {Promise<boolean>} si ha arrancat
   */
  async function reproduir(opcions = {}) {
    if (aturat || acabat || estat === 'reproduint') return false;
    delegarInici = !!opcions?.delegarInici;
    await carregaGuio;
    if (!plans?.length) plans = GUIÓ_RESERVA.acte1.plans;
    t = 0;
    fosa = 0;
    tActe2 = 0;
    fase = 'acte1';
    plaActiu = -1;
    actualitzarActe2._sacseig = false;
    muntar();
    posarEscoltadors();
    estat = 'reproduint';
    ctx?.bus?.emit?.(EV.MUSICA, { pista: 'intro_joc' });
    ctx?.bus?.emit?.(EV.SO, { nom: 'intro_inici', volum: 0.7 });
    return true;
  }

  /** Lleva-ho tot (canvi de nivell, o el PROFESSOR ho vol net). */
  function destruir() {
    aturat = true;
    treureEscoltadors();
    if (dom) {
      dom.arrel?.remove?.();
      document.documentElement?.classList?.remove?.('intro-v13-activa');
      dom = null;
    }
    estat = 'inactiva';
  }

  /* Posada en marxa automàtica amb `?intro` (o `config.intro`). */
  async function auto() {
    const te = typeof location !== 'undefined' ? location.search : '';
    const vol = ctx?.config?.intro === true || /[?&]intro\b/.test(te);
    if (vol) await reproduir();
  }
  auto();

  return {
    reproduir,
    saltar,
    pausar,
    reprendre,
    actualitzar,
    destruir,
    /** @returns {'inactiva'|'reproduint'|'pausada'|'acabada'} */
    estat: () => estat,
    /** Estat menut per a la prova i el HUD de depuració. */
    estadistiques: () => ({
      estat,
      fase,
      t: +t.toFixed(2),
      pla: plaActiu,
      plans: plans.length,
      acabat,
      engegades,
      salts,
      total: plans.reduce((s, p) => s + p.durada, 0) + (guio.acte2?.actiu === false ? 0 : (guio.acte2?.durada ?? 0)),
    }),
    /**
     * Només per a proves i captures: salta a l'acte 2 (el descens 3D), opcionalment
     * ja començat (`desDe` segons dins del descens, per a vorer els ulls oberts
     * sense esperar els 8 s sencers).
     * @param {number} [desDe]
     * @returns {boolean}
     */
    anarAActe2(desDe = 0) {
      if (acabat || aturat) return false;
      if (!dom) muntar();
      const total1 = plans.reduce((s, p) => s + p.durada, 0);
      t = total1;
      comencarActe2();
      tActe2 = Math.max(0, Math.min((guio.acte2?.durada ?? 8) - 0.2, Number(desDe) || 0));
      return true;
    },
    /** El guió carregat (per a la prova i per a FETS). */
    guio: () => guio,
    /**
     * Porta el rellotge de la intro a l'inici d'un pla (per a les captures i per
     * a depurar). Mou **el temps**, no només el DOM: si només canviara la capa,
     * el bucle la tornaria a canviar al fotograma següent (passà en la primera
     * tanda de captures: els huit plans eixien amb la primera imatge).
     * @param {number} i
     * @param {number} [marge] segons dins del pla (per vore el Ken Burns començat)
     */
    anarAPla(i, marge = 0.05) {
      if (!dom) muntar();
      if (!Number.isFinite(i)) return false;
      const idx = Math.max(0, Math.min(plans.length - 1, Math.floor(i)));
      let inici = 0;
      for (let k = 0; k < idx; k += 1) inici += plans[k].durada;
      t = inici + Math.max(0, Math.min(plans[idx].durada - 0.1, marge));
      fase = 'acte1';
      plaActiu = -1;
      if (dom?.capes) dom.capes.style.opacity = '1';
      if (dom?.arrel) dom.arrel.style.background = '#07040b';
      // Encén la capa bona de seguida (sense esperar el creuament) i apaga la resta.
      for (let k = 0; k < plans.length; k += 1) escenificarPla(k, true);
      escenificarPla(idx, true);
      return true;
    },
  };
}

export default crearIntro;
