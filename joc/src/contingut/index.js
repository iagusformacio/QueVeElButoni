/**
 * QUE VE EL BUTONI! — Paquet CONTINGUT (agent FETS).
 * -------------------------------------------------
 * L5: base (encaminador de pantalles) + director + Iaia + HUD/panells/
 * minimapa/alertes/info (L3) + menús/bestiari/final (L4) + sintetitzador/
 * efectes/musica (L5).
 *
 * Exporta una LLISTA de mòduls (`main.js` fa `PAQUETS.flat()`). L'ordre
 * importa: `base` crea #ui i registra l'únic servei 'ui'; la resta s'hi
 * afigen amb `registrarPantalla()` o `Object.assign`, MAI amb un segon
 * registrar el servei 'ui'. Així no hi ha dos mòduls escrivint alhora dins
 * de #fets-pantalla.
 *
 * Propietari: FETS. Llicència del projecte.
 */
import { EV, MODE, FASE, VERSIO_CONTRACTE } from '../nucli/contracte.js';
import director from './mentora/director.js';
import iaia from './ui/iaia.js';
import hud from './ui/hud.js';
import panells from './ui/panells.js';
import minimapa from './ui/minimapa.js';
import alertes from './ui/alertes.js';
import info from './ui/info.js';
import tactil from './ui/tactil.js';
import portaMarcador from './ui/porta_marcador.js';
import onadaHud from './ui/onada_hud.js';
import onadaCares from './ui/onada_cares.js';
import objectiuBarra from './ui/objectiu.js';
import mapaTerreta from './ui/mapa_terreta.js';
import mapaPorta from './ui/mapa_porta.js';
import iaiaReserva from './ui/iaia_reserva.js';
import comptadorSala from './ui/comptador_sala.js';
import recercaHud from './ui/recerca_hud.js';
import targetaPresentacio from './ui/targeta_presentacio_modul.js';
import targetesCua from './ui/targetes_cua.js';
import menus from './ui/menus.js';
import bestiari from './ui/bestiari.js';
import final from './ui/final.js';
import b14Peniscola from './ui/b14_peniscola.js';
import efectesUi from './ui/efectes_ui.js';
import so from './so/index.js';

/** Fallback mínim: els estils reals viuen a ui/estils.css; açò tapa el HUD si el CSS arriba tard. */
const ESTILS_FALLBACK = `
<style id="fets-estils-base">
  #ui{position:fixed;inset:0;pointer-events:none;color:#ede3d1;
      font-family:Georgia,"Palatino Linotype",serif;overflow:hidden}
  #ui .interactiu{pointer-events:auto}
  #ui .fets-pantalla{position:absolute;inset:0;display:none;place-items:center;
      z-index:80;background:#0d0812;text-align:center}
  #ui .fets-pantalla.oberta{display:grid}
  #ui.fets-menu-obert .fets-hud,
  #ui.fets-menu-obert .fets-panell,
  #ui.fets-menu-obert .fets-minimapa,
  #ui.fets-menu-obert .fets-iaia,
  #ui.fets-menu-obert .fets-info,
  #ui.fets-menu-obert .fets-alertes{visibility:hidden!important;pointer-events:none!important}
</style>`;

/** Esquelet buit: cada mòdul d'ui és amo del seu contenidor. */
const ESQUELET = `
  <div class="fets-hud interactiu" id="fets-hud"></div>
  <div class="fets-panell fets-marc interactiu" id="fets-panell"></div>
  <div class="fets-minimapa fets-marc interactiu" id="fets-minimapa"></div>
  <div class="fets-alertes" id="fets-alertes"></div>
  <div class="fets-info fets-marc" id="fets-info"></div>
  <div class="fets-avis" id="fets-avis"></div>
  <div class="fets-pantalla interactiu" id="fets-pantalla"></div>`;

/** Pantalles que `tancar()` considera superposades (no són el joc). */
const SUPERPOSADES = new Set(['bestiari', 'opcions', 'credits', 'ajuda']);

/** Envia esdeveniments anònims a GoatCounter quan hi ha xarxa; mai bloca en offline. */
function enviarAnalitica(ctx, ruta, titol) {
  if (ctx?.config?.prova === true) return;
  if (typeof window === 'undefined') return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  const gc = window.goatcounter;
  if (typeof gc?.count !== 'function') return;
  try {
    gc.count({ path: ruta, title: titol, event: true });
  } catch { /* sense xarxa o bloquejador */ }
}

/** Mòdul base: #ui, servei 'ui', modes, tecles i encaminador de pantalles. */
const base = {
  id: 'contingut.base',
  contracte: VERSIO_CONTRACTE,

  /** Crea l'esquelet de la interfície i registra el servei 'ui'. */
  init(ctx) {
    this.ctx = ctx;
    this.doc = ctx.doc ?? (typeof document !== 'undefined' ? document : null);
    this._pantalla = 'menu';
    this._pestanya = 0;
    this._avisRestant = 0;
    this._desubscriure = [];

    const ui = this.doc?.getElementById?.('ui');
    if (!ui) {
      ctx.log?.('contingut.base', 'no hi ha #ui; el joc continua sense interfície');
      this.el = {};
      return;
    }
    ui.innerHTML = ESTILS_FALLBACK + ESQUELET;
    this.el = {
      ui,
      avis: this.doc?.getElementById?.('fets-avis'),
      pantalla: this.doc?.getElementById?.('fets-pantalla'),
    };
    const p = this.el.pantalla;
    if (p?.style) {
      p.style.position = 'absolute';
      p.style.inset = '0';
      p.style.zIndex = '80';
      p.style.display = 'none';
      p.style.placeItems = 'center';
      p.style.background = '#0d0812';
    }

    this._registrarServei();
    this._escoltar(ctx);
    this.servei.mostrar('menu');
  },

  /** Canvia el mode del jugador i avisa la resta amb MODE_CANVI. */
  posarMode(mode, tipus = null) {
    const j = this.ctx.estat.jugador;
    j.mode = mode;
    j.modeTipus = tipus;
    this.ctx.bus.emit(EV.MODE_CANVI, { mode, tipus });
  },

  /** Registra l'únic servei 'ui'. Les pantalles s'hi afigen després. */
  _registrarServei() {
    const servei = {
      _pantalla: 'menu',
      _pantallaAnterior: 'menu',
      _pantalles: new Map(),
      avis: (clau, segons = 3) => this.avis(clau, segons),
      mostrar: (pantalla, dades) => this.mostrar(pantalla, dades),
      registrarPantalla: (nom, fn) => {
        servei._pantalles.set(nom, fn);
        // base.init() obri 'menu' abans que els mòduls L4 s'hagen registrat.
        // Si la pantalla que s'acaba de registrar és la que ja estava oberta,
        // la repintem amb el handler definitiu en lloc del fallback de L3.
        if (servei._pantalla === nom) servei.mostrar(nom);
      },
      tancar: () => this.tancar(),
      ocupada: () => servei._pantalla !== 'joc',
      pausar: () => this.ctx.pausar(),
      pestanya: (n) => this.pestanya(n),
      pestanyaActual: () => this._pestanya,
      posarMode: (mode, tipus) => this.posarMode(mode, tipus),
      bestiari: (dades) => this.servei.mostrar('bestiari', dades),
    };
    this.servei = servei;
    this.ctx.serveis.registrar('ui', servei);
  },

  /** Encamina la pantalla al mòdul L4 que l'ha registrada, o al fallback. */
  mostrar(pantalla, dades = {}) {
    const s = this.servei;
    if (pantalla !== s._pantalla) s._pantallaAnterior = s._pantalla;
    s._pantalla = pantalla;
    this._pantalla = pantalla;
    this.el?.ui?.classList.toggle('fets-menu-obert', pantalla !== 'joc');
    if (pantalla !== 'final') this.el?.pantalla?.classList.remove('fets-crema');
    const handler = s._pantalles.get(pantalla);
    if (handler) return handler(dades);
    return this._mostrarFallback(pantalla, dades);
  },

  /** Tanca la superposició actual. Torna true si n'ha tancat alguna. */
  tancar() {
    const s = this.servei;
    if (!SUPERPOSADES.has(s._pantalla)) {
      if (s._pantalla === 'pausa') { this.ctx.pausar(false); return true; }
      return false;
    }
    let desti = s._pantallaAnterior ?? 'joc';
    if (SUPERPOSADES.has(desti)) {
      const enJoc = this.ctx.estat.nivell.fase === FASE.JOC && !this.ctx.estat.temps.pausat;
      desti = enJoc ? 'joc' : 'pausa';
    }
    s.mostrar(desti);
    return true;
  },

  /** Subscriu els esdeveniments que necessita la base. */
  _escoltar(ctx) {
    const on = (ev, fn) => this._desubscriure.push(ctx.bus.on(ev, fn));
    on(EV.JOC_INICI, () => {
      this.servei.mostrar('joc');
      const idNivell = ctx.dades?.nivell?.id ?? ctx.estat?.nivell?.id ?? 'nivell1';
      enviarAnalitica(ctx, `partida/inici/${idNivell}`, `Inici · ${idNivell}`);
    });
    on(EV.JOC_PAUSA, ({ pausat, motiu }) => {
      if (ctx.estat.nivell.fase !== FASE.JOC) return;
      // B07 (CLAUDE 12:45) + B07b (CLAUDE 14:40): una pausa PER MOTIU no és una
      // pausa del jugador. Una targeta, una carta, una cinemàtica o la intro paren
      // el rellotge però no volen que s'obriga el menú de pausa per davall —el
      // menjaria els clics i enfosquiria la pantalla—. **Només `jugador`** (la
      // tecla P, el botó de pausa) canvia de pantalla. `'manual'` és el nom vell.
      if (!obriMenuDePausa(motiu)) return;
      const p = this.servei._pantalla;
      if (SUPERPOSADES.has(p) || p === 'final') return;
      this.servei.mostrar(pausat ? 'pausa' : 'joc');
    });
    on(EV.JOC_FI, (dades) => {
      this.servei.mostrar('final', dades);
      const idNivell = ctx.dades?.nivell?.id ?? ctx.estat?.nivell?.id ?? 'nivell1';
      const resultat = dades?.resultat === 'victoria' ? 'victoria' : 'derrota';
      enviarAnalitica(ctx, `partida/${resultat}/${idNivell}`, `Final ${resultat} · ${idNivell}`);
    });
    on(EV.TECLA, ({ codi }) => this._tecla(codi));
  },

  /** Gestiona les tecles pròpies del CONTINGUT (P0-10). */
  _tecla(codi) {
    const { ctx } = this;
    if (codi === 'KeyP') { ctx.pausar(); return; }
    if (codi === 'Escape') {
      if (this.servei.tancar()) return;
      if (ctx.estat.jugador.mode !== MODE.MA) this.posarMode(MODE.MA, null);
      else ctx.pausar();
      return;
    }
    if (codi === 'Equal' || codi === 'Minus') {
      ctx.posarVelocitat(ctx.estat.temps.velocitat + (codi === 'Equal' ? 1 : -1));
      return;
    }
    if (/^Digit[1-4]$/.test(codi)) {
      this.servei.pestanya(Number(codi.slice(-1)) - 1);
      return;
    }
    if (codi === 'KeyB') {
      if (this.servei._pantalla === 'bestiari') this.servei.tancar();
      else this.servei.bestiari();
      return;
    }
    // R18.4 · IAGUS 30/10 · `M` musica, com diu la llegenda (`ajuda.tecles`). Alterna
    // silenci/so de la musica i ho diu amb un avis flotant (claus que ja existien:
    // `so.silenciat` i `so.actiu`).
    if (codi === 'KeyM') {
      const so = ctx.serveis?.obtenir?.('so');
      if (typeof so?.alternarMusica === 'function') {
        const silenciat = so.alternarMusica();
        this.avis(silenciat ? 'so.silenciat' : 'so.actiu', 1.2);
      }
      return;
    }
    if (codi === 'KeyH' || codi === 'Home') {
      const perola = ctx.dades?.nivell?.perola;
      if (perola) {
        ctx.bus.emit(EV.CAMERA_ANAR, { x: perola.x + 0.5, z: perola.z + 0.5, suau: true });
      }
      return;
    }
    if (codi === 'KeyG') {
      const porta = ctx.dades?.nivell?.portaHerois;
      if (porta) {
        ctx.bus.emit(EV.CAMERA_ANAR, { x: porta.x + 0.5, z: porta.z + 0.5, suau: true });
      }
      return;
    }
  },

  /** Fallback de pestanya mentre panells.js no ha mutat el servei. */
  pestanya(n) {
    this._pestanya = Math.max(0, Math.min(3, n | 0));
    const claus = [
      'ui.pestanya.sales', 'ui.pestanya.pirotecnia',
      'ui.pestanya.encanteris', 'ui.pestanya.criatures',
    ];
    this.avis(claus[this._pestanya], 1.4);
  },

  /** Mostra un avís flotant. */
  avis(clau, segons = 3) {
    if (!this.el?.avis) return;
    const t = this.ctx.t;
    const text = typeof clau === 'string' && t.te(clau) ? t(clau) : String(clau);
    this.el.avis.textContent = text;
    this.el.avis.classList.add('visible');
    this._avisRestant = Math.max(0.5, segons);
  },

  /**
   * Pantalla mínima si els mòduls L4 no s'han aplicat. Amb L4 instal·lat,
   * totes crides passen pel registre i este codi no s'executa.
   */
  _mostrarFallback(pantalla, dades = {}) {
    const el = this.el;
    if (!el?.pantalla) return;
    if (pantalla === 'joc') {
      el.pantalla.classList.remove('oberta');
      el.pantalla.innerHTML = '';
      if (el.pantalla.style) el.pantalla.style.display = 'none';
      return;
    }
    if (el.pantalla.style) {
      el.pantalla.style.display = 'grid';
      el.pantalla.style.position = 'absolute';
      el.pantalla.style.inset = '0';
      el.pantalla.style.zIndex = '80';
      el.pantalla.style.background = '#0d0812';
    }
    const { ctx } = this;
    const boto = (id, clau, secundari = false) =>
      `<button id="${id}" class="${secundari ? 'secundari' : ''}">${ctx.t(clau)}</button>`;
    let html = '';
    if (pantalla === 'menu' || pantalla === 'bestiari') {
      html = `<div><h1>${ctx.t('joc.titol')}</h1><h2>${ctx.t('joc.subtitol')}</h2>
        <p>${ctx.t('nivell1.nom')}</p>${boto('fets-jugar', 'menu.jugar')}</div>`;
    } else if (pantalla === 'pausa') {
      html = `<div><h1>${ctx.t('menu.pausa')}</h1><p>${ctx.t('menu.pausa.text')}</p>
        ${boto('fets-continuar', 'menu.continuar')}
        ${boto('fets-opcions', 'menu.opcions', true)}</div>`;
    } else if (pantalla === 'final') {
      const guanyat = dades.resultat === 'victoria';
      /* IAGUS 31/10 · M-05 · text propi del nivell si existix (Morella: Sexenni). */
      const idNiv = ctx.dades?.nivell?.id ?? ctx.estat?.nivell?.id ?? null;
      const txNiv = (sufix, clauGen) => (idNiv && ctx.t.te?.(`nivell.${idNiv}.${sufix}`)
        ? ctx.t(`nivell.${idNiv}.${sufix}`) : ctx.t(clauGen));
      html = `<div><h1>${txNiv(guanyat ? 'victoria.titol' : 'derrota.titol', guanyat ? 'fi.victoria.titol' : 'fi.derrota.titol')}</h1>
        <p>${txNiv(guanyat ? 'victoria' : 'derrota', guanyat ? 'fi.victoria.text' : 'fi.derrota.text')}</p>
        <p>${ctx.t('fi.bunyols', { n: dades.bunyols ?? 0 })}</p>
        ${boto('fets-reiniciar', 'menu.reiniciar')}</div>`;
    }
    el.pantalla.innerHTML = html;
    el.pantalla.classList.add('oberta');
    el.pantalla.querySelector('#fets-jugar')?.addEventListener('click', () => ctx.iniciarPartida());
    el.pantalla.querySelector('#fets-continuar')?.addEventListener('click', () => ctx.pausar(false));
    el.pantalla.querySelector('#fets-reiniciar')?.addEventListener('click', () => location.reload());
  },

  /** Només el temporitzador de l'avis: el HUD el pinta ui/hud.js. */
  frame(dt) {
    if (!this.el?.avis || this._avisRestant <= 0) return;
    this._avisRestant -= dt;
    if (this._avisRestant <= 0) this.el.avis.classList.remove('visible');
  },
};

/**
 * B07b (CLAUDE 14:40) · Quin motiu de pausa obri el menú de pausa.
 *
 * `true` només per al motiu del jugador (`'jugador'`, o el seu nom vell `'manual'`,
 * o cap motiu, que és com cridaven els qui no en passaven). Per a `targeta`,
 * `carta`, `intro`, `cinematica`… la partida es para, es veu la targeta i res més:
 * ni menú ni pantalla enfosquida.
 *
 * És una funció i no una condició dins del `on(...)` perquè es puga provar sense
 * muntar el DOM sancer (ho fa `proves/pausa_motius.prova.mjs`).
 */
export function obriMenuDePausa(motiu) {
  if (motiu === null || motiu === undefined || motiu === '') return true;
  const m = String(motiu);
  return m === 'jugador' || m === 'manual';
}

export default [
  base, director, iaia, hud, panells, minimapa, alertes, info, tactil,
  portaMarcador,
  onadaHud,
  objectiuBarra,
  mapaTerreta,
  mapaPorta,
  onadaCares,
  iaiaReserva,
  comptadorSala,
  recercaHud,
  targetaPresentacio,
  targetesCua,
  menus, bestiari, final,
  b14Peniscola,
  efectesUi,
  ...so,
];
