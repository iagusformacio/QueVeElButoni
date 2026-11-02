/**
 * demo.js — El motor de IAGUS en un navegador, sense esperar ningú.
 * =================================================================
 * Obrir `joc/demo/index.html` i vore el cau: el mapa 48×48 que es va revelant,
 * les sales, les torxes, les criatures suplents caminant, el minimapa (F2), la
 * targeta de números (F3), la qualitat (F5), el mode foto (F6) i les dos
 * cinemàtiques grans (C i D).
 *
 * Per a què servix: **per a respondre les preguntes que en Node no tenen
 * resposta.** En Node no hi ha WebGL: els fps de veritat, el bloom, el pixelat
 * i el PNG de la foto són mentida o no existixen. Ací existixen, i el HUD els
 * ensenya tal com ixen, sense maquillar.
 *
 * El món el fa `nucli_demo.js`, un nucli de joguina. Ni ART ni ELENA ni FETS:
 * el que es veu són **els suplents del motor**, que és exactament el punt.
 *
 * I damunt del motor hi ha **el taulell de serveis** (`registre.js`): qualsevol
 * agent pot registrar el seu servei i vore'l funcionar ací sense integrar-se.
 * Els tres exemples de `serveis_exemple.js` són la plantilla.
 *
 * Tecles:  C cremà · D drac · M el Moro Mussa · X derrota · P possessió ·
 *          L revelar el cau · H amagar el HUD · F2–F6 les del motor ·
 *          S el panell de serveis · 1–9 munta/desmunta eixe servei.
 */

import motor from '../src/motor/index.js';
import { crearNucliDemo } from './nucli_demo.js';
import { crearRegistre } from './registre.js';
import { registrarExemples } from './serveis_exemple.js';
import { TERRENY, BANDOL, SALA, MONSTRE, ITEM, EV } from '../src/nucli/contracte.js';

/* ───────────────────────── opcions per URL ───────────────────────── */

/**
 * @returns {object} les opcions de la demo (`?qualitat=baixa&entitats=40`…)
 */
export function opcionsDeLaUrl() {
  const p = new URLSearchParams(location.search);
  const num = (clau, defecte) => (p.has(clau) ? Number(p.get(clau)) : defecte);
  const bool = (clau, defecte) => (p.has(clau) ? p.get(clau) !== '0' : defecte);
  return {
    qualitat: p.get('qualitat') ?? 'alta',
    entitats: num('entitats', 24),
    postproces: bool('postproces', true),
    autoQualitat: bool('autoQualitat', false),
    depuracio: bool('depuracio', false),
    minimapa: bool('minimapa', false),
    escalaInterna: p.has('escala') ? num('escala', 0.6) : null,
    // `?serveis=art.cartell,caixa.hud` per a vore'n uns quants; `?serveis=cap` cap.
    serveis: p.get('serveis'),
  };
}

/* ───────────────────────────── el món ───────────────────────────── */

/**
 * Cava el cau i hi posa les sales i les criatures.
 * @param {object} nucli
 * @param {object} opcions
 */
export function construirMon(nucli, opcions) {
  const { mapa, sales, entitats } = nucli;

  /* 1. El cau: roca a tot, i una caverna del 6 al 42 amb una séquia pel mig. */
  mapa.lot(() => {
    for (let z = 6; z <= 41; z++) {
      for (let x = 6; x <= 41; x++) {
        const séquia = z === 24 && x > 12 && x < 36;
        mapa.posarTerreny(x, z, séquia ? TERRENY.AIGUA : TERRENY.SOL);
        mapa.posarPropietari(x, z, BANDOL.MONSTRES);
      }
    }
    // Vetes de caramel i pedreres de torró, com al joc de veritat.
    for (let i = 0; i < 40; i++) {
      const x = 8 + nucli.ctx.atzar.enter(0, 30);
      const z = 8 + nucli.ctx.atzar.enter(0, 30);
      mapa.posarTerreny(x, z, i % 3 === 0 ? TERRENY.TORRO : i % 3 === 1 ? TERRENY.VETA : TERRENY.RUINA);
    }
  });

  /** @param {number} x0 @param {number} z0 @param {number} ample @returns {object[]} */
  const rect = (x0, z0, ample) => {
    const out = [];
    for (let z = z0; z < z0 + ample; z++) for (let x = x0; x < x0 + ample; x++) out.push({ x, z });
    return out;
  };

  /* 2. La Perola i el Pou (3×3, com al joc) i sis sales més. */
  sales.crear(SALA.PEROLA, rect(20, 20, 3), BANDOL.MONSTRES, {});
  sales.crear(SALA.POU, rect(30, 30, 3), BANDOL.MONSTRES, {});
  sales.crear(SALA.CAU, rect(8, 8, 6), BANDOL.MONSTRES, {});
  sales.crear(SALA.FORN, rect(33, 8, 5), BANDOL.MONSTRES, {});
  sales.crear(SALA.SAC, rect(8, 33, 5), BANDOL.MONSTRES, {});
  sales.crear(SALA.TRINQUET, rect(26, 36, 6), BANDOL.MONSTRES, {});
  sales.crear(SALA.TALLER, rect(36, 22, 5), BANDOL.MONSTRES, {});
  sales.crear(SALA.BAR, rect(14, 14, 4), BANDOL.MONSTRES, {});

  /* 3. La població: butonis, bubotes i companyia. */
  const TIPUS = [
    MONSTRE.BUTONI,
    MONSTRE.BUBOTA,
    MONSTRE.QUARANTAMAULA,
    MONSTRE.HOME_DEL_SAC,
    MONSTRE.BRUIXA,
    MONSTRE.DIMONI,
  ];
  const criatures = [];
  for (let i = 0; i < opcions.entitats; i++) {
    const x = 9 + nucli.ctx.atzar.enter(0, 30);
    const z = 9 + nucli.ctx.atzar.enter(0, 30);
    const tipus = TIPUS[i % TIPUS.length];
    const e = entitats.crear(tipus, {
      x,
      z,
      vida: i % 4 === 0 ? 18 : 40, // algunes ferides: així es veuen les barres
      vidaMax: 40,
      bandol: BANDOL.MONSTRES,
    });
    criatures.push({ id: e.id, destí: { x, z }, espera: Math.random() * 2 });
  }
  // Dos objectes que es vegen damunt del sòl (una pila de caramels i un cartell).
  entitats.crear(ITEM.CARAMELS ?? 'pila_caramels', { x: 19, z: 23, categoria: 'item', vida: 1, vidaMax: 1 });
  entitats.crear('cartell', { x: 25, z: 19, categoria: 'decorat', vida: 1, vidaMax: 1 });

  // Es revela el que envolta la Perola: la resta es descobrix navegant o amb L.
  mapa.revelarRect(17, 17, 27, 27);
  return { criatures };
}

/* ─────────────────────── la vida de la demo ─────────────────────── */

/**
 * Les criatures es mouen cap a un destí i, quan hi arriben, en trien un altre.
 * No hi ha física ni col·lisions: això és de la jugabilitat, no del motor.
 * @param {object} nucli
 * @param {object[]} criatures
 * @param {number} dt
 */
export function moureCriatures(nucli, criatures, dt) {
  const { entitats, mapa } = nucli;
  for (const c of criatures) {
    const e = entitats.get(c.id);
    if (!e) continue;
    const dx = c.destí.x - e.x;
    const dz = c.destí.z - e.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.2) {
      c.espera -= dt;
      e.anim = 'repos';
      if (c.espera <= 0) {
        c.destí = { x: 9 + Math.random() * 30, z: 9 + Math.random() * 30 };
        c.espera = 0.5 + Math.random() * 2.5;
      }
      continue;
    }
    const pas = 1.6 * dt;
    const nx = e.x + (dx / dist) * pas;
    const nz = e.z + (dz / dist) * pas;
    if (mapa.esSolid(Math.floor(nx), Math.floor(nz))) {
      c.destí = { x: 9 + Math.random() * 30, z: 9 + Math.random() * 30 };
      continue;
    }
    e.x = nx;
    e.z = nz;
    e.rot = Math.atan2(dx, dz);
    e.anim = 'caminar';
  }
}

/* ────────────────────────────── el HUD ────────────────────────────── */

/**
 * Una targeta fixa amb els números crus i les tecles. Tot amb estils en línia:
 * la pàgina no carrega res de fora.
 * @returns {{actualitzar: Function, log: Function, alternar: Function}}
 */
function crearHud() {
  const caixa = document.createElement('div');
  caixa.style.cssText = [
    'position:fixed', 'top:10px', 'left:10px', 'z-index:10',
    'font:12px/1.45 ui-monospace,Menlo,Consolas,monospace',
    'color:#e8e2f2', 'background:rgba(12,8,18,0.82)',
    'border:1px solid #4a3a6b', 'border-radius:6px',
    'padding:8px 10px', 'max-width:330px', 'pointer-events:none',
    'text-shadow:0 1px 0 #000', 'white-space:pre',
  ].join(';');
  document.body.appendChild(caixa);

  const tecles = document.createElement('div');
  tecles.style.cssText = [
    'position:fixed', 'bottom:10px', 'left:10px', 'z-index:10',
    'font:11px/1.5 ui-monospace,Menlo,Consolas,monospace',
    'color:#9a8ab0', 'background:rgba(12,8,18,0.7)',
    'border:1px solid #332a44', 'border-radius:6px',
    'padding:6px 9px', 'pointer-events:none', 'white-space:pre',
  ].join(';');
  tecles.textContent =
    'C cremà   D drac   M moro mussa   X derrota   P possessió\n' +
    'L revelar el cau   H amagar el HUD   S serveis (1–9 munta/desmunta)\n' +
    'F2 plànol   F3 números   F4 postproc   F5 qualitat   F6 foto (R dispara, G guarda)';
  document.body.appendChild(tecles);

  return {
    actualitzar(linies) {
      caixa.textContent = linies;
    },
    alternar() {
      const amagat = caixa.style.display === 'none';
      caixa.style.display = amagat ? 'block' : 'none';
      tecles.style.display = amagat ? 'block' : 'none';
      return !amagat;
    },
  };
}

/* ─────────────────────── el panell de serveis ─────────────────────── */

/**
 * La llista de serveis registrats, en una targeta a la dreta. S'obri amb S i
 * cada servei es munta o desmunta amb el seu número. És la manera que té un
 * agent de vore el seu treball sol, sense llevar el dels altres.
 * @param {object} registre
 * @returns {{alternar: Function, visible: Function, pintar: Function}}
 */
function crearPanellServeis(registre) {
  const caixa = document.createElement('div');
  caixa.style.cssText = [
    'position:fixed', 'top:10px', 'right:10px', 'z-index:11',
    'font:12px/1.5 ui-monospace,Menlo,Consolas,monospace',
    'color:#e8e2f2', 'background:rgba(12,8,18,0.9)',
    'border:1px solid #4a3a6b', 'border-radius:6px',
    'padding:8px 11px', 'max-width:360px', 'pointer-events:none',
    'text-shadow:0 1px 0 #000', 'white-space:pre', 'display:none',
  ].join(';');
  // `display` també a mà: així el panell es pot provar amb un DOM de joguina
  // (que no entén `cssText`) i en el navegador es veu igual.
  caixa.style.display = 'none';
  document.body.appendChild(caixa);

  const marques = { muntat: '✔', registrat: '·', aturat: '·', error: '✖' };

  return {
    /**
     * Repinta la llista. Es crida a cada mig segon, com el HUD: així mai no
     * ensenya un estat vell.
     */
    pintar() {
      const e = registre.estadistiques();
      const linies = e.serveis.map((s, i) => {
        const marca = marques[s.estat] ?? '·';
        return `${marca} ${i + 1} ${s.nom.padEnd(20)} v${s.versio.padEnd(7)} ${s.descripcio}`.trimEnd();
      });
      caixa.textContent =
        `SERVEIS  ${e.muntats}/${e.registrats} en marxa` +
        `${e.ambError ? `  · ${e.ambError} amb error` : ''}\n` +
        (linies.length ? linies.join('\n') : '(cap registrat)') +
        '\n\nS tanca · 1–9 munta o desmunta';
    },
    alternar() {
      const amagat = caixa.style.display === 'none';
      caixa.style.display = amagat ? 'block' : 'none';
      if (amagat) this.pintar();
      return amagat;
    },
    visible: () => caixa.style.display !== 'none',
  };
}

/* ───────────────────────────── arrencada ───────────────────────────── */

/**
 * Monta el món, el motor i el bucle. El crida `index.html`.
 * @param {object} [opcionsExtra]
 * @returns {object} maneta (per a provar-ho o parar-ho des de fora)
 */
export function arrencar(opcionsExtra = {}) {
  const opcions = { ...opcionsDeLaUrl(), ...opcionsExtra };

  const nucli = crearNucliDemo({
    llavor: 1999,
    config: {
      qualitat: opcions.qualitat,
      escalaInterna: opcions.escalaInterna,
      postproces: opcions.postproces,
      autoQualitat: opcions.autoQualitat,
      debug: true,
      minimapa: opcions.minimapa,
      depuracio: opcions.depuracio,
    },
  });
  const { ctx, bus } = nucli;
  const { criatures } = construirMon(nucli, opcions);

  const hud = crearHud();

  motor.init(ctx);
  const servei = ctx.serveis.obtenir('motor');

  /* ── el taulell de serveis: el que altres agents vullen vore funcionant ── */
  const registre = crearRegistre({ log: (m, t) => ctx.log?.(m, t) });
  registrarExemples(registre);
  const engegat = registre.engegar({
    ctx,
    bus,
    motor,
    nucli,
    escena: servei.escena,
    serveis: opcions.serveis,
  });
  const panell = crearPanellServeis(registre);

  /* ── tecles de la demo (les del motor F2–F6 ja van totes soles) ── */
  /** Primera criatura viva, per a la possessió. */
  const unaCriatura = () => nucli.entitats.totes().find((e) => e.categoria === 'monstre' && !e.enMa) ?? null;

  window.addEventListener('keydown', (ev) => {
    if (ev.code === 'KeyC') servei.cinematica('crema');
    else if (ev.code === 'KeyD') servei.cinematica('drac');
    else if (ev.code === 'KeyM') servei.cinematica('entrada_mussa');
    else if (ev.code === 'KeyX') servei.cinematica('derrota');
    else if (ev.code === 'KeyL') nucli.mapa.revelarRect(0, 0, 47, 47);
    else if (ev.code === 'KeyH') hud.alternar();
    else if (ev.code === 'KeyS') panell.alternar();
    else if (/^Digit[1-9]$/.test(ev.code)) {
      const llista = registre.llistar();
      const triat = llista[Number(ev.code.slice(5)) - 1];
      if (triat) {
        registre.commutar(triat.nom);
        panell.pintar();
      }
    }
    else if (ev.code === 'KeyP') {
      const e = unaCriatura();
      if (e) ctx.estat.jugador.possessio = ctx.estat.jugador.possessio === e.id ? null : e.id;
    }
    // Una tecla dins d'una cinemàtica l'atura (Escape també ho fa).
    void EV;
  });

  /* ── el bucle ── */
  let anterior = performance.now();
  let acumulat = 0;
  let fotogrames = 0;
  let fps = 0;
  let aturat = false;
  let revelat = 0;
  let voltes = 0;

  /**
   * @param {number} ara
   */
  function bucle(ara) {
    if (aturat) return;
    voltes++;
    const dt = Math.min(0.1, (ara - anterior) / 1000);
    anterior = ara;

    // El mapa es va descobrint: un anell nou cada mig segon.
    revelat += dt;
    if (revelat > 0.5) {
      revelat = 0;
      const r = Math.min(22, 6 + Math.floor(performance.now() / 900));
      nucli.mapa.revelarRect(Math.max(0, 24 - r), Math.max(0, 24 - r), Math.min(47, 24 + r), Math.min(47, 24 + r));
    }

    moureCriatures(nucli, criatures, dt);
    registre.actualitzar(dt, { ctx, motor, nucli });
    motor.frame(dt, ctx);
    motor.render(ctx);

    // fps de veritat: comptats sobre el rellotge del navegador.
    fotogrames++;
    acumulat += dt;
    if (acumulat >= 0.5) {
      fps = fotogrames / acumulat;
      fotogrames = 0;
      acumulat = 0;
      pintar(servei, ctx, fps);
      if (panell.visible()) panell.pintar();
    }
    requestAnimationFrame(bucle);
  }

  /**
   * @param {object} servei
   * @param {object} ctx
   * @param {number} fps
   * @param {object} nucli
   * @param {object} info
   */
  function pintar(servei, ctx, fps, nucli, info) {
    const e = servei.estadistiques();
    const cin = motor.cinematiques;
    const post = motor.postproces?.muntat ? (motor.postproces.actiu() ? 'sí' : 'apagat') : 'NO (complements)';
    const infoRender = motor.escenaCtl.renderer.info?.render ?? {};
    const est = { serveis: registre.estadistiques() };
    hud.actualitzar(
      [
        `fps ${fps.toFixed(0).padStart(4)}   (${(1000 / Math.max(1, fps)).toFixed(1)} ms)`,
        `draw calls ${String(infoRender.calls ?? info.calls ?? '?').padStart(4)}   tris ${String(infoRender.triangles ?? '?')}`,
        `qualitat ${e.qualitat} (escala ${e.escala})`,
        `postproc ${post}`,
        `entitats ${e.entitats}  barres ${e.barres}  ombres ${e.ombres}`,
        `torxes ${e.torxes?.torxes ?? 0} (${e.torxes?.llums ?? 0} llums)  sales ${e.llumsSala}`,
        `mobles ${e.mobles?.instancies ?? 0} inst  ${e.mobles?.piles ?? 0} piles`,
        `cinemàtica ${cin?.nomActual() ?? '—'}${cin?.fase() ? ` (${cin.fase()})` : ''}`,
        `possessió ${e.possessio ?? '—'}   foto ${e.foto ?? 0}/24`,
        `minimapa ${e.minimapa ? 'sí' : 'no'}   depuració ${e.depuracio ? 'sí' : 'no'}`,
        `hora ${String(ctx.estat.temps.hora).padStart(2, '0')}:${String(ctx.estat.temps.minut).padStart(2, '0')}`,
        `serveis ${est.serveis.muntats}/${est.serveis.registrats}` +
          (est.serveis.ambError ? ` (${est.serveis.ambError} ✖)` : '') +
          '   [S]',
        ...registre.liniesHud().map((l) => l.text),
      ].join('\n'),
    );
  }

  requestAnimationFrame((ara) => {
    anterior = ara;
    bucle(ara);
  });

  const maneta = {
    motor,
    nucli,
    servei,
    criatures,
    registre,
    panell,
    /** Què ha passat en muntar els serveis (noms, errors, omesos). */
    engegat,
    /** Para el bucle (per a proves). */
    detenir() {
      aturat = true;
      registre.aturar();
      motor.destruir();
    },
    get fps() {
      return fps;
    },
    /** Quantes voltes ha fet el bucle: la manera de saber que està viu. */
    get fotogrames() {
      return voltes;
    },
  };
  window.demo = maneta; // per a jugar des de la consola del navegador
  return maneta;
}

export default arrencar;
