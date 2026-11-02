/**
 * HUD superior (FETS · L3): caramels, Por, rellotge, monstres i controls.
 * ----------------------------------------------------------------------
 * És l'únic lloc que escriu dins #fets-hud. Totes les etiquetes ixen de
 * ctx.t() i tots els llindars de ctx.estat o ctx.dades.equilibri: no hi ha
 * cap xifra escrita a mà. També injecta el full d'estils del paquet amb un
 * <link> local (sense cap recurs de xarxa). No cal importar res de MOTOR:
 * la velocitat i la pausa es demanen a ctx.posarVelocitat() i ctx.pausar().
 */
import { CATEGORIA, MONSTRE, VERSIO_CONTRACTE } from '../../nucli/contracte.js';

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
      capacitat: per('fets-hud-capacitat'),
      por: per('fets-hud-por'),
      porValor: per('fets-hud-por-valor'),
      barra: per('fets-hud-barra-por')?.firstElementChild,
      monstres: per('fets-hud-monstres'),
      butonis: per('fets-hud-butoris'),
      recerca: per('fets-hud-recerca'),
      barraRecerca: per('fets-hud-barra-recerca')?.firstElementChild,
      mes: per('fets-hud-velocitat-mes'),
      menys: per('fets-hud-velocitat-menys'),
      velocitat: per('fets-hud-velocitat'),
      pausa: per('fets-hud-pausa'),
      rellotge: per('fets-hud-rellotge'),
    };
    if (!this.el.caramels) return;
    const t = (clau, params) => ctx.t(clau, params);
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
    this.acumulat = 0;
    this.pintar();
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

    escriure(el.caramels, t('ui.caramels', { n: Math.floor(r.caramels ?? 0) }));
    escriure(el.capacitat, cap ? t('ui.caramels_capacitat', {
      n: Math.floor(r.caramels ?? 0), max: Math.floor(cap),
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
    this.acumulat = (this.acumulat ?? 0) + dt;
    if (this.acumulat < PERIODE) return;
    this.acumulat = 0;
    this.pintar();
  },
};

export default modul;
