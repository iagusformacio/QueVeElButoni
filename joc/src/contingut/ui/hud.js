/**
 * HUD superior (FETS · L3): caramels, Por, rellotge, monstres i controls.
 * ----------------------------------------------------------------------
 * És l'únic lloc que escriu dins #fets-hud. Totes les etiquetes ixen de
 * ctx.t() i tots els llindars de ctx.estat o ctx.dades.equilibri: no hi ha
 * cap xifra escrita a mà. També injecta el full d'estils del paquet amb un
 * <link> local (sense cap recurs de xarxa). No cal importar res de MOTOR:
 * la velocitat i la pausa es demanen a ctx.posarVelocitat() i ctx.pausar().
 */
import { EV, CATEGORIA, MONSTRE, VERSIO_CONTRACTE } from '../../nucli/contracte.js';

const ID_ESTILS = 'fets-estils-l3';
/** Segons reals entre repintats del HUD; és presentació, no joc. */
const PERIODE = 0.2;

/** Carrega ui/estils.css una sola volta, amb una ruta relativa al mòdul. */
function carregarEstils(doc) {
  if (!doc?.head || typeof doc.getElementById !== 'function') return;
  if (doc.getElementById(ID_ESTILS)) return;
  const link = doc.createElement('link');
  link.id = ID_ESTILS;
  link.rel = 'stylesheet';
  try {
    link.href = new URL('./estils.css', import.meta.url).href;
  } catch {
    link.href = 'joc/src/contingut/ui/estils.css';
  }
  doc.head.appendChild(link);
}

const MARC = `
<div class="fets-hud-item" id="fets-hud-caramels"></div>
<span class="fets-hud-delta" id="fets-hud-caramels-delta" aria-hidden="true"></span>
<div class="fets-hud-item" id="fets-hud-capacitat"></div>
<div class="fets-hud-item" id="fets-hud-por"></div>
<div class="fets-barra" id="fets-hud-barra-por"><span></span></div>
<div class="fets-hud-item" id="fets-hud-por-valor"></div>
<div class="fets-hud-item" id="fets-hud-monstres"></div>
<div class="fets-hud-item" id="fets-hud-butoris"></div>
<div class="fets-hud-item" id="fets-hud-recerca"></div>
<div class="fets-barra" id="fets-hud-barra-recerca"><span></span></div>
<div class="fets-hud-separador"></div>
<div class="fets-hud-item interactiu">
  <button class="fets-boto-mini" id="fets-hud-perola" type="button">🏠</button>
  <button class="fets-boto-mini" id="fets-hud-musica" type="button">🔊</button>
  <button class="fets-boto-mini" id="fets-hud-velocitat-mes" type="button"></button>
  <button class="fets-boto-mini" id="fets-hud-velocitat-menys" type="button"></button>
  <span id="fets-hud-velocitat"></span>
  <button class="fets-boto-mini" id="fets-hud-pausa" type="button"></button>
  <span class="fets-rellotge" id="fets-hud-rellotge"></span>
</div>`;

/** Compta els monstres d'un tipus sense suposar cap mètode extra del ctx. */
function comptaMonstres(ctx, tipus = null) {
  const llista = ctx.entitats?.perCategoria(CATEGORIA.MONSTRE) ?? [];
  if (!tipus) return llista.length;
  let n = 0;
  for (const e of llista) if (e.tipus === tipus) n++;
  return n;
}

/** Capacitat i Por màxima: les fixa el nucli des d'equilibri. */
function capacitat(ctx) {
  return ctx.estat?.recursos?.caramelsMax
    ?? ctx.dades?.equilibri?.recursos?.capacitatPerola ?? 0;
}
function porMax(ctx) {
  return ctx.estat?.recursos?.porMax
    ?? ctx.dades?.equilibri?.recursos?.porMax ?? 0;
}

/** Evita escriure en el DOM si el text no ha canviat. */
function escriure(node, text) {
  if (node && node.textContent !== text) node.textContent = text;
}

/** La pàgina completa inclou tant el llenç 3D com els controls superposats. */
export function botoPantalla(doc, pare, compacte = false) {
  const arrel = doc?.documentElement;
  const entrar = arrel?.requestFullscreen ?? arrel?.webkitRequestFullscreen;
  const eixir = doc?.exitFullscreen ?? doc?.webkitExitFullscreen;
  if (!entrar || !eixir || (doc.fullscreenEnabled ?? doc.webkitFullscreenEnabled) === false) return;
  const boto = doc.createElement('button');
  boto.type = 'button';
  boto.className = compacte ? 'fets-boto-mini' : 'secundari';
  boto.dataset.butoniPantalla = compacte ? 'icona' : 'text';
  pare.appendChild(boto);
  actualitzarPantalla(doc, boto);
  boto.addEventListener('click', async () => {
    try {
      if (doc.fullscreenElement || doc.webkitFullscreenElement) {
        await eixir.call(doc);
      } else {
        try { await entrar.call(arrel, { navigationUI: 'hide' }); }
        catch { await entrar.call(arrel); }
      }
      actualitzarPantalla(doc, boto);
    } catch {
      boto.textContent = compacte ? '!' : 'Pantalla completa no disponible';
      boto.title = 'El navegador ha rebutjat el canvi de pantalla';
    }
  });
  return boto;
}

function actualitzarPantalla(doc, boto) {
  const plena = !!(doc.fullscreenElement || doc.webkitFullscreenElement);
  const text = plena ? 'Eixir de pantalla completa' : 'Pantalla completa';
  boto.dataset.plena = plena ? '1' : '0';
  boto.title = `${text} (F)`;
  boto.setAttribute('aria-label', text);
  if (boto.dataset.butoniPantalla !== 'icona') {
    boto.textContent = text;
    return;
  }
  const traç = plena ? 'M3 9h6V3m6 0v6h6M3 15h6v6m6 0v-6h6' : 'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6';
  boto.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="${traç}"/></svg>`;
}

const modul = {
  id: 'contingut.ui.hud',
  contracte: VERSIO_CONTRACTE,

  /** @param {object} ctx */
  init(ctx) {
    this.ctx = ctx;
    this.doc = ctx.doc ?? (typeof document !== 'undefined' ? document : null);
    carregarEstils(this.doc);
    const amfit = this.doc?.getElementById?.('fets-hud');
    this.arrel = amfit;
    if (!amfit) return;
    amfit.innerHTML = MARC;
    const per = (id) => this.doc?.getElementById?.(id);
    this.el = {
      caramels: per('fets-hud-caramels'),
      caramelsDelta: per('fets-hud-caramels-delta'),
      capacitat: per('fets-hud-capacitat'),
      por: per('fets-hud-por'),
      porValor: per('fets-hud-por-valor'),
      barra: per('fets-hud-barra-por')?.firstElementChild,
      monstres: per('fets-hud-monstres'),
      butonis: per('fets-hud-butoris'),
      recerca: per('fets-hud-recerca'),
      barraRecerca: per('fets-hud-barra-recerca')?.firstElementChild,
      perola: per('fets-hud-perola'),
      musica: per('fets-hud-musica'),
      mes: per('fets-hud-velocitat-mes'),
      menys: per('fets-hud-velocitat-menys'),
      velocitat: per('fets-hud-velocitat'),
      pausa: per('fets-hud-pausa'),
      rellotge: per('fets-hud-rellotge'),
    };
    if (!this.el.caramels) return;
    const t = (clau, params) => ctx.t(clau, params);
    this._caramelsAnteriors = null;
    this._deltaRestant = 0;

    if (this.el.perola) {
      const etPerola = 'Centra la càmera a la Perola (H)';
      this.el.perola.title = etPerola;
      this.el.perola.setAttribute?.('aria-label', etPerola);
      this.el.perola.addEventListener?.('click', () => {
        const p = ctx.dades?.nivell?.perola;
        if (p) ctx.bus?.emit?.(EV.CAMERA_ANAR, { x: p.x + 0.5, z: p.z + 0.5, suau: true });
      });
    }
    if (this.el.musica) {
      this._actualitzarBotoMusica(false, t);
      this.el.musica.addEventListener?.('click', () => {
        const so = ctx.serveis?.obtenir?.('so');
        const silenciat = !!so?.alternarMusica?.();
        this._actualitzarBotoMusica(silenciat, t);
      });
    }
    // El signe visible el posa estils.css amb ::before; açò és l'etiqueta accessible.
    this.el.mes.title = t('ui.velocitat.mes');
    this.el.mes.setAttribute('aria-label', t('ui.velocitat.mes'));
    this.el.menys.title = t('ui.velocitat.menys');
    this.el.menys.setAttribute('aria-label', t('ui.velocitat.menys'));
    this.el.pausa.textContent = t('menu.pausa');
    this.el.mes.addEventListener('click', () => {
      ctx.posarVelocitat((ctx.estat.temps.velocitat ?? 1) + 1);
    });
    this.el.menys.addEventListener('click', () => {
      ctx.posarVelocitat((ctx.estat.temps.velocitat ?? 1) - 1);
    });
    this.el.pausa.addEventListener('click', () => ctx.pausar());
    if (typeof ResizeObserver !== 'undefined') {
      this._mida = new ResizeObserver(() => {
        if (amfit.offsetHeight) this.doc.documentElement.style.setProperty('--alt-barra', amfit.offsetHeight + 'px');
      });
      this._mida.observe(amfit);
    }
    if (this.el.pausa?.parentNode) botoPantalla(this.doc, this.el.pausa.parentNode, true);
    this._canviPantalla = () => {
      for (const boto of this.doc.querySelectorAll('[data-butoni-pantalla]')) actualitzarPantalla(this.doc, boto);
    };
    this.doc.addEventListener?.('fullscreenchange', this._canviPantalla);
    this.doc.addEventListener?.('webkitfullscreenchange', this._canviPantalla);
    this._teclaPantalla = (ev) => {
      if (ev?.code !== 'KeyF' || ev.repeat || ev.ctrlKey || ev.altKey || ev.metaKey) return;
      const tag = ev.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const boto = this.doc?.querySelector?.('[data-butoni-pantalla]');
      boto?.click?.();
    };
    this.doc.addEventListener?.('keydown', this._teclaPantalla);
    this.acumulat = 0;
    this.pintar();
  },

  destruir() {
    this._mida?.disconnect();
    this.doc?.removeEventListener?.('fullscreenchange', this._canviPantalla);
    this.doc?.removeEventListener?.('webkitfullscreenchange', this._canviPantalla);
    this.doc?.removeEventListener?.('keydown', this._teclaPantalla);
  },

  _actualitzarBotoMusica(silenciat, t) {
    const boto = this.el?.musica;
    if (!boto) return;
    boto.textContent = silenciat ? '🔇' : '🔊';
    boto.classList?.toggle?.('actiu', !!silenciat);
    const etiqueta = t(silenciat ? 'so.silenciat' : 'so.actiu');
    boto.title = etiqueta;
    boto.setAttribute?.('aria-label', etiqueta);
  },

  /** I7: barra i text de recerca. Sense #ui no peta. */
  _pintarRecerca(t) {
    const { ctx, el } = this;
    if (!el?.recerca) return;
    const rec = ctx.serveis?.obtenir?.('joc.recerca')?.estat?.()
      ?? ctx.serveis?.obtenir?.('joc')?.recerca?.();
    if (!rec || rec.acabada || !rec.tipus) {
      escriure(el.recerca, t('ui.sense_recerca'));
      if (el.barraRecerca) el.barraRecerca.style.width = '0%';
      return;
    }
    const nom = rec.nom ?? rec.tipus;
    escriure(el.recerca, t('recerca.inici_fitxa', { nom }));
    const p = rec.percentatge ?? 0;
    if (el.recerca.title !== undefined) {
      el.recerca.title = t('ui.recerca', { nom, p });
    }
    if (el.barraRecerca) {
      el.barraRecerca.style.width = `${Math.max(0, Math.min(100, p))}%`;
    }
  },

  /** Escriu els valors actuals. Només canvia el DOM quan cal. */
  pintar() {
    const { ctx, el } = this;
    if (!el?.caramels) return;
    const t = (clau, params) => ctx.t(clau, params);
    const r = ctx.estat.recursos;
    const tm = ctx.estat.temps;
    const cap = capacitat(ctx);
    const pm = porMax(ctx);
    const por = Math.max(0, r.por ?? 0);
    const hora = Math.floor(tm.hora ?? 0) % 24;
    const minut = Math.floor(tm.minut ?? 0);

    const actualCar = Math.floor(r.caramels ?? 0);
    const maxCap = Math.floor(cap);
    escriure(el.caramels, t('ui.caramels', { n: actualCar }));
    el.caramels.classList?.toggle?.('ple', maxCap > 0 && actualCar >= maxCap);
    el.caramels.classList?.toggle?.('baix', actualCar < 200);
    if (this._caramelsAnteriors !== null && el.caramelsDelta) {
      const diff = actualCar - this._caramelsAnteriors;
      if (diff !== 0) {
        el.caramelsDelta.textContent = diff > 0 ? `+${diff}` : String(diff);
        el.caramelsDelta.classList?.remove?.('positiu', 'negatiu');
        el.caramelsDelta.classList?.add?.('visible', diff > 0 ? 'positiu' : 'negatiu');
        this._deltaRestant = 1.2;
      }
    }
    this._caramelsAnteriors = actualCar;

    escriure(el.capacitat, cap ? t('ui.caramels_capacitat', {
      n: actualCar, max: maxCap,
    }) : '');
    escriure(el.por, t('ui.por'));
    escriure(el.porValor, pm ? t('ui.caramels_capacitat', {
      n: Math.floor(por), max: Math.floor(pm),
    }) : '');
    if (el.barra) {
      const pct = pm > 0 ? Math.max(0, Math.min(100, (por / pm) * 100)) : 0;
      el.barra.style.width = `${pct}%`;
    }
    escriure(el.monstres, `${t('ui.monstres')}: ${comptaMonstres(ctx)}`);
    escriure(el.butonis, `${t('ui.butonis')}: ${comptaMonstres(ctx, MONSTRE.BUTONI)}`);
    this._pintarRecerca(t);
    const so = ctx.serveis?.obtenir?.('so');
    const estatSilenci = so?.silenciat ?? so?.musicaSilenciada;
    if (typeof estatSilenci === 'boolean') this._actualitzarBotoMusica(estatSilenci, t);
    if (el.velocitat?.dataset) el.velocitat.dataset.ritme = '×' + (tm.velocitat ?? 1);
    escriure(el.velocitat, t('ui.velocitat', { v: tm.velocitat ?? 1 }));
    escriure(el.rellotge, t('ui.hora', {
      h: String(hora).padStart(2, '0'), m: String(minut).padStart(2, '0'),
    }));
    if (el.pausa) {
      const parat = !!tm.pausat;
      el.pausa.classList.toggle('actiu', parat);
      el.pausa.title = parat ? t('ui.pausat') : t('menu.pausa');
    }
  },

  /** @param {number} dt @param {object} ctx */
  frame(dt) {
    if (!this.el?.caramels) return;
    if (this._deltaRestant > 0) {
      this._deltaRestant -= dt;
      if (this._deltaRestant <= 0) {
        this._deltaRestant = 0;
        this.el.caramelsDelta?.classList?.remove?.('visible');
      }
    }
    this.acumulat = (this.acumulat ?? 0) + dt;
    if (this.acumulat < PERIODE) return;
    this.acumulat = 0;
    this.pintar();
  },
};

export default modul;
