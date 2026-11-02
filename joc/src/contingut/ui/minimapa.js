/**
 * Minimapa del cau (FETS · L3 · ampliat I9 amb trampes, portes i plànols).
 * ------------------------------------------------------------------------
 * Llenç de 48×48 caselles amb la llegenda de nivell1.json i l'estat viu de
 * ctx.mapa. La capa de terreny es pinta en un llenç auxiliar NOMÉS quan arriba
 * MAPA_CANVI / MAPA_CANVI_LOT / SALA_*; les defenses (portes, trampes i
 * plànols), les entitats i el cursor es repinten a ~5 Hz, no a cada fotograma.
 * Clicar envia EV.CAMERA_ANAR (qui mou la càmera és MOTOR).
 *
 * I9: consulta `joc.trampes` i `joc.portes` si existixen (amb reserva neta a
 * `ctx.entitats` si encara no hi són) per a marcar portes tancades/obertes,
 * trampes pirotècniques instal·lades i plànols pendents amb icones llegibles.
 * No importa cap paquet alié, no usa recursos externs i no escriu cap text
 * literal: l'únic rètol ix de ctx.t('ui.minimapa').
 */
import {
  EV, TERRENY, BANDOL, COLOR_BANDOL, COLOR_SALA, ITEM, PORTA, TRAMPA,
  CATEGORIA, CATEGORIA_DE_TIPUS, VERSIO_CONTRACTE,
} from '../../nucli/contracte.js';

/** Colors de terreny (decoratius; no són xifres de joc). */
const COLOR_TERRENY = Object.freeze({
  [TERRENY.ROCA]: '#241c17',
  [TERRENY.TERRA]: '#4a3325',
  [TERRENY.VETA]: '#ffb340',
  [TERRENY.TORRO]: '#d9a15b',
  [TERRENY.SOL]: '#6b5a45',
  [TERRENY.MUR_FORT]: '#8d8478',
  [TERRENY.AIGUA]: '#2f6f8f',
  [TERRENY.RUINA]: '#9a8f7a',
  [TERRENY.PORTA_HEROIS]: '#ff8a1f',
});

const COLOR_AMAGAT = '#0c0812';
const COLOR_CURSOR = '#ede3d1';
const COLOR_CONTORN = '#120a18';
const COLOR_PLANOL = '#ffd86b';

const COLOR_TRAMPA = Object.freeze({
  [TRAMPA.MASCLET]: '#ff941f',
  [TRAMPA.TRACA]: '#ffb833',
  [TRAMPA.SOCARRAT]: '#e07a2c',
  [TRAMPA.PONENTA]: '#ff4f2b',
});

/** Segons entre repintats d'entitats: cinc vegades per segon. */
const PERIODE_ENTITATS = 0.2;

function hex(n) {
  return `#${(Number(n) >>> 0).toString(16).padStart(6, '0')}`;
}

/** Recorre les entitats sense exigir un mètode concret del contenidor. */
function* entitats(ctx) {
  const e = ctx?.entitats;
  if (!e) return;
  if (typeof e.totes === 'function') { yield* e.totes(); return; }
  if (typeof e.perCategoria !== 'function') return;
  for (const c of Object.values(CATEGORIA)) {
    const llista = e.perCategoria(c);
    if (llista && typeof llista[Symbol.iterator] === 'function') yield* llista;
  }
}

/** Color d'un punt d'entitat segons el bàndol i la categoria. */
function colorEntitat(e) {
  const b = e.bandol;
  if (b === BANDOL.HEROIS) return '#ff6338';
  if (b === BANDOL.MONSTRES) return '#ba7af0';
  const cat = e.categoria ?? CATEGORIA_DE_TIPUS[e.tipus];
  if (cat === CATEGORIA.HEROI) return hex(COLOR_BANDOL[BANDOL.HEROIS]);
  if (cat === CATEGORIA.MONSTRE) return hex(COLOR_BANDOL[BANDOL.MONSTRES]);
  return '#e0d0b0';
}

/** Determina si la porta talla un passadís est-oest (barra vertical) o nord-sud (horitzontal). */
function portaVertical(mapa, x, z) {
  if (typeof mapa?.esSolid !== 'function') return false;
  const solidNS = (mapa.dins?.(x, z - 1) ? mapa.esSolid(x, z - 1) : true)
    && (mapa.dins?.(x, z + 1) ? mapa.esSolid(x, z + 1) : true);
  const solidEO = (mapa.dins?.(x - 1, z) ? mapa.esSolid(x - 1, z) : true)
    && (mapa.dins?.(x + 1, z) ? mapa.esSolid(x + 1, z) : true);
  if (solidNS && !solidEO) return true;
  return false;
}

/** Recull les trampes instal·lades via servici `joc.trampes` (o reserva d'entitats). */
function obtenirTrampes(ctx) {
  const srv = ctx?.serveis?.obtenir?.('joc.trampes');
  if (typeof srv?.instalades === 'function') {
    const llista = srv.instalades();
    if (Array.isArray(llista)) return llista;
  }
  const res = [];
  for (const e of entitats(ctx)) {
    const cat = e.categoria ?? CATEGORIA_DE_TIPUS[e.tipus];
    if (cat === CATEGORIA.TRAMPA) res.push(e);
  }
  return res;
}

/** Recull les portes instal·lades i el seu estat oberta/tancada via `joc.portes` (o reserva). */
function obtenirPortes(ctx) {
  const srv = ctx?.serveis?.obtenir?.('joc.portes');
  const llista = typeof srv?.totes === 'function' ? srv.totes() : null;
  const fonts = Array.isArray(llista) ? llista : (() => {
    const r = [];
    for (const e of entitats(ctx)) {
      const cat = e.categoria ?? CATEGORIA_DE_TIPUS[e.tipus];
      if (cat === CATEGORIA.PORTA) r.push(e);
    }
    return r;
  })();
  return fonts
    .filter((p) => p && !p.dades?.trencada)
    .map((p) => ({
      ent: p,
      oberta: typeof srv?.oberta === 'function' ? !!srv.oberta(p) : !!p.dades?.oberta,
    }));
}

/** Recull els destins dels plànols en cua o en terra per a mostrar-los discrets. */
function obtenirPlanols(ctx) {
  const destins = [];
  const srv = ctx?.serveis?.obtenir?.('joc.trampes');
  if (typeof srv?.cua === 'function') {
    for (const o of srv.cua() ?? []) {
      if (Number.isFinite(o?.desti?.x) && Number.isFinite(o?.desti?.z)) {
        destins.push({ x: Math.floor(o.desti.x), z: Math.floor(o.desti.z) });
      }
    }
  }
  for (const e of entitats(ctx)) {
    if (e.tipus !== ITEM.PLANOL) continue;
    const dx = Number.isFinite(e.dades?.desti?.x) ? Math.floor(e.dades.desti.x) : Math.floor(e.x);
    const dz = Number.isFinite(e.dades?.desti?.z) ? Math.floor(e.dades.desti.z) : Math.floor(e.z);
    if (Number.isFinite(dx) && Number.isFinite(dz)) destins.push({ x: dx, z: dz });
  }
  return destins;
}

const modul = {
  id: 'contingut.ui.minimapa',
  contracte: VERSIO_CONTRACTE,

  /** @param {object} ctx */
  init(ctx) {
    this.ctx = ctx;
    this.doc = ctx.doc ?? (typeof document !== 'undefined' ? document : null);
    const amfit = this.doc?.getElementById?.('fets-minimapa');
    this.arrel = amfit;
    if (!amfit) return;
    amfit.innerHTML = `
      <div class="fets-minimapa-titol" id="fets-minimapa-titol"></div>
      <canvas class="interactiu" id="fets-minimapa-llenc"></canvas>`;
    this.titol = this.doc?.getElementById?.('fets-minimapa-titol');
    if (this.titol) this.titol.textContent = ctx.t('ui.minimapa');
    this.llenc = this.doc?.getElementById?.('fets-minimapa-llenc');
    if (!this.llenc) return;

    const nivell = ctx.dades?.nivell ?? {};
    this.amplada = nivell.amplada ?? ctx.mapa?.amplada ?? 0;
    this.alcada = nivell.alcada ?? ctx.mapa?.alcada ?? 0;
    this.files = Array.isArray(nivell.files) ? nivell.files : [];
    this.llegenda = nivell.llegenda ?? {};
    // 6 px interns per casella = 288×288 (múltiple exacte 2× del CSS 144×144),
    // prou resolució per a distingir nítidament rombes de trampa i barres de porta.
    this.cella = 6;
    if (!this.amplada || !this.alcada) return;
    this.llenc.width = this.amplada * this.cella;
    this.llenc.height = this.alcada * this.cella;
    this.pintor = typeof this.llenc.getContext === 'function'
      ? this.llenc.getContext('2d') : null;
    if (!this.pintor) return;
    this.base = this.doc.createElement('canvas');
    this.base.width = this.llenc.width;
    this.base.height = this.llenc.height;
    this.pintorBase = typeof this.base.getContext === 'function'
      ? this.base.getContext('2d') : null;
    this.brut = true;
    this.cursor = null;
    this.acumulat = 0;

    const marcar = () => { this.brut = true; };
    for (const ev of [EV.MAPA_CANVI, EV.MAPA_CANVI_LOT, EV.SALA_CREADA,
      EV.SALA_CANVIADA, EV.SALA_ELIMINADA]) {
      ctx.bus.on(ev, marcar);
    }
    ctx.bus.on(EV.SOBRE_CASELLA, (d) => {
      this.cursor = d && Number.isInteger(d.x) && Number.isInteger(d.z)
        ? { x: d.x, z: d.z } : null;
    });
    this.llenc.addEventListener('click', (ev) => this.clic(ev));
    this.pintarBase();
    this.pintar();
  },

  /** Terreny estàtic més els canvis vius del mapa i sales. Només quan cal. */
  pintarBase() {
    const { ctx } = this;
    const p = this.pintorBase;
    if (!p || !this.brut) return;
    const c = this.cella;
    p.fillStyle = COLOR_AMAGAT;
    p.fillRect(0, 0, this.base.width, this.base.height);
    const mapa = ctx.mapa;
    const funciona = (nom) => typeof mapa?.[nom] === 'function';
    for (let z = 0; z < this.alcada; z++) {
      for (let x = 0; x < this.amplada; x++) {
        if (funciona('revelat') && !mapa.revelat(x, z)) continue;
        const llegenda = this.llegenda[this.files[z]?.[x]] ?? {};
        let terreny = TERRENY[llegenda.terreny];
        if (funciona('terreny')) {
          const viu = mapa.terreny(x, z);
          if (typeof viu === 'number') terreny = viu;
        }
        let color = COLOR_TERRENY[terreny] ?? COLOR_AMAGAT;
        const salaId = funciona('salaId') ? mapa.salaId(x, z) : null;
        let teSala = false;
        if (salaId) {
          const objSala = ctx.sales?.get?.(salaId) ?? ctx.sales?.obtenir?.(salaId) ?? null;
          const tipus = objSala?.tipus ?? null;
          if (tipus && COLOR_SALA[tipus]) {
            color = hex(COLOR_SALA[tipus]);
            teSala = true;
          }
        }
        p.fillStyle = color;
        p.fillRect(x * c, z * c, c, c);
        const amo = funciona('propietari') ? mapa.propietari(x, z) : BANDOL[llegenda.propietari];
        if (!teSala && (amo === BANDOL.MONSTRES || amo === BANDOL.HEROIS)) {
          p.globalAlpha = 0.42;
          p.fillStyle = hex(COLOR_BANDOL[amo]);
          p.fillRect(x * c, z * c, c, c);
          p.globalAlpha = 1;
        }
        if (funciona('bloquejat') && mapa.bloquejat(x, z)) {
          p.fillStyle = '#8d8478';
          p.fillRect(x * c, z * c, c, 1);
        }
      }
    }
    this.brut = false;
  },

  /** Dibuixa una icona de trampa pirotècnica (rombe taronja-daurat amb nucli viu). */
  _pintarTrampa(p, trampa) {
    if (!Number.isFinite(trampa?.x) || !Number.isFinite(trampa?.z)) return;
    const mapa = this.ctx?.mapa;
    const tx = Math.floor(trampa.x);
    const tz = Math.floor(trampa.z);
    if (typeof mapa?.revelat === 'function' && !mapa.revelat(tx, tz)) return;
    const cx = (tx + 0.5) * this.cella;
    const cz = (tz + 0.5) * this.cella;
    const r = this.cella * 0.68;
    p.save();
    p.beginPath();
    p.moveTo(cx, cz - r);
    p.lineTo(cx + r, cz);
    p.lineTo(cx, cz + r);
    p.lineTo(cx - r, cz);
    p.closePath();
    p.fillStyle = COLOR_TRAMPA[trampa.tipus] ?? '#ff941f';
    p.fill();
    p.lineWidth = 1.2;
    p.strokeStyle = COLOR_CONTORN;
    p.stroke();
    p.fillStyle = '#fff5b8';
    p.fillRect(Math.round(cx - 1), Math.round(cz - 1), 2, 2);
    p.restore();
  },

  /** Dibuixa una icona de porta (barra massissa si és tancada; brancals oberts si és oberta). */
  _pintarPorta(p, item) {
    const porta = item?.ent;
    if (!Number.isFinite(porta?.x) || !Number.isFinite(porta?.z)) return;
    const mapa = this.ctx?.mapa;
    const px = Math.floor(porta.x);
    const pz = Math.floor(porta.z);
    if (typeof mapa?.revelat === 'function' && !mapa.revelat(px, pz)) return;
    const c = this.cella;
    const x0 = px * c;
    const z0 = pz * c;
    const vert = portaVertical(mapa, px, pz);
    const esReixa = porta.tipus === PORTA.REIXA;
    const colorCos = item.oberta ? '#8ce874' : (esReixa ? '#cde8ff' : '#ebb85e');

    p.save();
    if (item.oberta) {
      // Brancals oberts als dos costats amb pas lliure al mig
      p.fillStyle = COLOR_CONTORN;
      if (vert) {
        p.fillRect(x0 + 1, z0 - 1, c - 2, 3);
        p.fillRect(x0 + 1, z0 + c - 2, c - 2, 3);
        p.fillStyle = colorCos;
        p.fillRect(x0 + 2, z0, c - 4, 2);
        p.fillRect(x0 + 2, z0 + c - 2, c - 4, 2);
      } else {
        p.fillRect(x0 - 1, z0 + 1, 3, c - 2);
        p.fillRect(x0 + c - 2, z0 + 1, 3, c - 2);
        p.fillStyle = colorCos;
        p.fillRect(x0, z0 + 2, 2, c - 4);
        p.fillRect(x0 + c - 2, z0 + 2, 2, c - 4);
      }
    } else {
      // Barra tancada d'extrem a extrem amb rebló central
      if (vert) {
        p.fillStyle = COLOR_CONTORN;
        p.fillRect(x0 + 1, z0 - 1, c - 2, c + 2);
        p.fillStyle = colorCos;
        p.fillRect(x0 + 2, z0, c - 4, c);
      } else {
        p.fillStyle = COLOR_CONTORN;
        p.fillRect(x0 - 1, z0 + 1, c + 2, c - 2);
        p.fillStyle = colorCos;
        p.fillRect(x0, z0 + 2, c, c - 4);
      }
      p.fillStyle = esReixa ? '#ffffff' : '#fff0a6';
      p.fillRect(x0 + Math.floor(c / 2) - 1, z0 + Math.floor(c / 2) - 1, 2, 2);
    }
    p.restore();
  },

  /** Dibuixa un marc puntejat discret per als plànols pendents d'instal·lar. */
  _pintarPlanol(p, desti) {
    const mapa = this.ctx?.mapa;
    if (typeof mapa?.revelat === 'function' && !mapa.revelat(desti.x, desti.z)) return;
    const c = this.cella;
    p.save();
    p.strokeStyle = COLOR_PLANOL;
    p.lineWidth = 1;
    p.strokeRect(desti.x * c + 1, desti.z * c + 1, c - 2, c - 2);
    p.restore();
  },

  /** Defenses (plànols, portes, trampes), criatures, Perola i cursor damunt del terreny. */
  pintar() {
    const p = this.pintor;
    if (!p) return;
    const c = this.cella;
    p.clearRect(0, 0, this.llenc.width, this.llenc.height);
    if (this.pintorBase) p.drawImage(this.base, 0, 0);

    const perola = this.ctx.dades?.nivell?.perola;
    if (perola) {
      p.fillStyle = hex(COLOR_SALA.perola ?? COLOR_BANDOL[BANDOL.MONSTRES]);
      p.fillRect((perola.x - 1) * c + c, (perola.z - 1) * c + c, c * 2, c * 2);
    }

    // 1) Plànols pendents, portes i trampes (I9)
    for (const pl of obtenirPlanols(this.ctx)) this._pintarPlanol(p, pl);
    for (const porta of obtenirPortes(this.ctx)) this._pintarPorta(p, porta);
    for (const trampa of obtenirTrampes(this.ctx)) this._pintarTrampa(p, trampa);

    // 2) Criatures i invasors vius (excloent trampes, portes, decorats i plànols)
    for (const e of entitats(this.ctx)) {
      if (!Number.isFinite(e.x) || !Number.isFinite(e.z) || e.enMa) continue;
      const cat = e.categoria ?? CATEGORIA_DE_TIPUS[e.tipus];
      if (cat === CATEGORIA.TRAMPA || cat === CATEGORIA.PORTA || cat === CATEGORIA.DECORAT) continue;
      if (e.tipus === ITEM.PLANOL) continue;
      const mida = cat === CATEGORIA.HEROI ? 5 : (cat === CATEGORIA.MONSTRE ? 4 : 3);
      const px = Math.round(e.x * c - mida * 0.5);
      const pz = Math.round(e.z * c - mida * 0.5);
      p.fillStyle = COLOR_CONTORN;
      p.fillRect(px - 1, pz - 1, mida + 2, mida + 2);
      p.fillStyle = colorEntitat(e);
      p.fillRect(px, pz, mida, mida);
    }

    if (this.cursor) {
      p.strokeStyle = COLOR_CURSOR;
      p.lineWidth = 1.2;
      p.strokeRect(this.cursor.x * c + 0.6, this.cursor.z * c + 0.6, c - 1.2, c - 1.2);
    }
  },

  /** Un clic al minimapa demana a MOTOR que moga la càmera. */
  clic(ev) {
    const rect = typeof this.llenc.getBoundingClientRect === 'function'
      ? this.llenc.getBoundingClientRect() : null;
    const ample = rect?.width || this.llenc.width;
    const alt = rect?.height || this.llenc.height;
    const x = Math.max(0, Math.min(this.amplada - 1,
      Math.floor(((ev.clientX - (rect?.left ?? 0)) / ample) * this.amplada)));
    const z = Math.max(0, Math.min(this.alcada - 1,
      Math.floor(((ev.clientY - (rect?.top ?? 0)) / alt) * this.alcada)));
    this.ctx.bus.emit(EV.CAMERA_ANAR, { x: x + 0.5, z: z + 0.5, suau: true });
  },

  /** @param {number} dt */
  frame(dt) {
    if (!this.pintor) return;
    this.acumulat = (this.acumulat ?? 0) + dt;
    if (this.acumulat < PERIODE_ENTITATS) return;
    this.acumulat = 0;
    this.pintarBase();
    this.pintar();
  },
};

export { obtenirTrampes, obtenirPortes, obtenirPlanols };
export default modul;
