/**
 * Minimapa tàctic del cau (FETS · L3 · ampliat I9 i modernitzat v1).
 * ------------------------------------------------------------------------
 * Llenç de 48×48 caselles amb la llegenda del nivell i l'estat viu de
 * ctx.mapa. La capa de terreny es pinta en un llenç auxiliar NOMÉS quan arriba
 * MAPA_CANVI / MAPA_CANVI_LOT / SALA_*; les defenses, entitats, batec de la
 * Perola, far del Pou, pings de radar i cursor es repinten a ~5 Hz (o ~16 Hz
 * mentre hi haja pings/alerta actius).
 * Clicar o arrossegar envia EV.CAMERA_ANAR (qui mou la càmera és MOTOR).
 */
import {
  EV, TERRENY, BANDOL, COLOR_BANDOL, COLOR_SALA, ITEM, PORTA, TRAMPA,
  SALA, CATEGORIA, CATEGORIA_DE_TIPUS, VERSIO_CONTRACTE,
} from '../../nucli/contracte.js';

/** Colors de terreny (decoratius; no són xifres de joc). */
const COLOR_TERRENY = Object.freeze({
  [TERRENY.ROCA]: '#221c33',
  [TERRENY.TERRA]: '#483450',
  [TERRENY.VETA]: '#ffb340',
  [TERRENY.TORRO]: '#d9a15b',
  [TERRENY.SOL]: '#886551',
  [TERRENY.MUR_FORT]: '#7d756b',
  [TERRENY.AIGUA]: '#288593',
  [TERRENY.RUINA]: '#8c816d',
  [TERRENY.PORTA_HEROIS]: '#ff7f24',
});

const COLOR_AMAGAT = '#100e1e';
const COLOR_CURSOR = '#f7ebd5';
const COLOR_CONTORN = '#110816';
const COLOR_PLANOL = '#ffd86b';

const COLOR_TRAMPA = Object.freeze({
  [TRAMPA.MASCLET]: '#ff941f',
  [TRAMPA.TRACA]: '#ffb833',
  [TRAMPA.SOCARRAT]: '#e07a2c',
  [TRAMPA.PONENTA]: '#ff4f2b',
});

/** Segons entre repintats en repòs i amb animació activa. */
const PERIODE_ENTITATS = 0.2;
const PERIODE_ACTIU = 0.06;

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
  const cat = e.categoria ?? CATEGORIA_DE_TIPUS[e.tipus];
  if (cat === CATEGORIA.DECORAT) return '#ffd36b';
  const b = e.bandol;
  if (b === BANDOL.HEROIS) return '#ff6845';
  if (b === BANDOL.MONSTRES) return '#d9acff';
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
  return solidNS && !solidEO;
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
    this.pings = [];
    this._temps = 0;
    this._alertaPerolaFins = 0;
    this._arrossegant = false;
    this.acumulat = 0;
    this.cursor = null;
    this.brut = true;

    const amfit = this.doc?.getElementById?.('fets-minimapa') ?? null;
    this.arrel = amfit;
    const nivell = ctx.dades?.nivell ?? {};
    this.amplada = nivell.amplada ?? ctx.mapa?.amplada ?? 0;
    this.alcada = nivell.alcada ?? ctx.mapa?.alcada ?? 0;
    this.files = Array.isArray(nivell.files) ? nivell.files : [];
    this.llegenda = nivell.llegenda ?? {};
    this.cella = 6;

    // Subscripcions tàctiques (funcionen fins i tot en proves sense DOM sencer)
    const marcar = () => { this.brut = true; };
    for (const ev of [EV.MAPA_CANVI, EV.MAPA_CANVI_LOT, EV.SALA_CREADA,
      EV.SALA_CANVIADA, EV.SALA_ELIMINADA]) {
      ctx.bus?.on?.(ev, marcar);
    }
    ctx.bus?.on?.(EV.SOBRE_CASELLA, (d) => {
      this.cursor = d && Number.isInteger(d.x) && Number.isInteger(d.z)
        ? { x: d.x, z: d.z } : null;
    });
    ctx.bus?.on?.(EV.ONADA_INICI, () => {
      const porta = this.ctx?.dades?.nivell?.portaHerois;
      if (porta) this.afegirPing(porta.x + 0.5, porta.z + 0.5, '#ffaa3b', 18, 1.5);
    });
    ctx.bus?.on?.(EV.ALERTA, (d) => {
      const esPerola = d?.tipus === 'perola';
      if (esPerola) this._alertaPerolaFins = this._temps + 4;
      const desti = Number.isFinite(d?.x) && Number.isFinite(d?.z)
        ? { x: d.x, z: d.z }
        : this.ctx?.dades?.nivell?.perola;
      if (desti) {
        this.afegirPing(desti.x + 0.5, desti.z + 0.5, esPerola ? '#ff4a3b' : '#ffb84d', 16, 1.35);
      }
    });
    ctx.bus?.on?.(EV.CRIATURA_ARRIBA, () => {
      const pous = this.ctx?.sales?.perTipus?.(SALA.POU) ?? [];
      const cPou = pous[0]?.id ? this.ctx?.sales?.centre?.(pous[0].id) : null;
      const p = cPou ?? this.ctx?.dades?.nivell?.pous?.[0];
      if (p) this.afegirPing(p.x + (cPou ? 0 : 0.5), p.z + (cPou ? 0 : 0.5), '#c98cff', 14, 1.2);
    });

    if (!amfit) return;
    amfit.innerHTML = `
      <button type="button" class="interactiu" id="fets-mapa-alterna" aria-controls="fets-minimapa-llenc">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M3 5l6-3 6 3 6-3v17l-6 3-6-3-6 3zM9 2v17M15 5v17"/></svg>
        <span>Mapa</span>
      </button>
      <div class="fets-minimapa-titol" id="fets-minimapa-titol"></div>
      <canvas class="interactiu" id="fets-minimapa-llenc" aria-label="Mapa del cau. Tria on vols moure la càmera"></canvas>
      <div class="fets-mapa-clau"><span>Cau</span><span>Invasors</span></div>`;
    const boto = this.doc.getElementById('fets-mapa-alterna');
    if (boto) {
      const mostrar = (obert) => {
        amfit.classList.toggle('obert', obert);
        boto.setAttribute('aria-expanded', String(obert));
        boto.querySelector('span').textContent = obert ? 'Amaga el mapa' : 'Mapa';
        if (obert && this.pintor) { this.pintarBase(); this.pintar(); }
      };
      let desat = true;
      try {
        const guardat = localStorage.getItem('butoni.minimapa.obert');
        desat = guardat === null ? true : guardat === '1';
      } catch { /* opcional */ }
      mostrar(desat);
      boto.addEventListener('click', () => {
        const obert = !amfit.classList.contains('obert');
        mostrar(obert);
        try { localStorage.setItem('butoni.minimapa.obert', obert ? '1' : '0'); } catch { /* sessió privada */ }
      });
    }
    this.titol = this.doc?.getElementById?.('fets-minimapa-titol');
    if (this.titol) this.titol.textContent = ctx.t('ui.minimapa');
    this.llenc = this.doc?.getElementById?.('fets-minimapa-llenc');
    if (!this.llenc || !this.amplada || !this.alcada) return;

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

    this.llenc.addEventListener('click', (ev) => this.clic(ev));
    this.llenc.addEventListener('pointerdown', (ev) => {
      this._arrossegant = true;
      this.llenc.setPointerCapture?.(ev.pointerId);
      this._moureCamara(ev, false);
    });
    this.llenc.addEventListener('pointermove', (ev) => {
      if (!this._arrossegant) return;
      this._moureCamara(ev, false);
    });
    const soltar = () => { this._arrossegant = false; };
    this.llenc.addEventListener('pointerup', soltar);
    this.llenc.addEventListener('pointercancel', soltar);

    this.pintarBase();
    this.pintar();
  },

  /** Afig un anell de radar animat en coordenades de casella. */
  afegirPing(x, z, color = '#f7ebd5', radiMax = 14, durada = 1.25) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    this.pings.push({ x, z, color, radiMax, durada, edat: 0 });
    if (this.pings.length > 16) this.pings.shift();
  },

  /** Terreny estàtic amb relleu i brillantors més els canvis vius del mapa i sales. */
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
        const px = x * c;
        const pz = z * c;
        p.fillStyle = color;
        p.fillRect(px, pz, c, c);

        // Relleu subtil per a distingir murs, vetes brillants, aigua i sòl propi
        if (terreny === TERRENY.ROCA || terreny === TERRENY.TERRA || terreny === TERRENY.MUR_FORT) {
          p.fillStyle = 'rgba(255, 232, 198, 0.08)';
          p.fillRect(px, pz, c, 1);
          p.fillStyle = 'rgba(0, 0, 0, 0.25)';
          p.fillRect(px, pz + c - 1, c, 1);
        } else if (terreny === TERRENY.VETA || terreny === TERRENY.TORRO) {
          p.fillStyle = '#fff0a8';
          p.fillRect(px + 1, pz + 1, 2, 2);
        } else if (terreny === TERRENY.AIGUA) {
          p.fillStyle = 'rgba(130, 210, 255, 0.22)';
          p.fillRect(px + ((x + z) & 1), pz + 2, c - 2, 1);
        }

        const amo = funciona('propietari') ? mapa.propietari(x, z) : BANDOL[llegenda.propietari];
        if (!teSala && (amo === BANDOL.MONSTRES || amo === BANDOL.HEROIS)) {
          p.globalAlpha = 0.42;
          p.fillStyle = hex(COLOR_BANDOL[amo]);
          p.fillRect(px, pz, c, c);
          p.globalAlpha = 1;
        } else if (teSala) {
          p.fillStyle = 'rgba(255, 226, 170, 0.16)';
          p.fillRect(px, pz, c, 1);
        }
        if (funciona('bloquejat') && mapa.bloquejat(x, z)) {
          p.fillStyle = '#9a9082';
          p.fillRect(px, pz, c, 1);
        }
      }
    }
    // Vinyeta perimetral suau
    p.strokeStyle = 'rgba(8, 5, 14, 0.72)';
    p.lineWidth = 4;
    p.strokeRect(1, 1, this.base.width - 2, this.base.height - 2);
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

  /** Halo radial suau compatible amb llenços simplificats. */
  _pintarHalo(p, cx, cz, r, colorIntern, colorExtern) {
    if (typeof p.createRadialGradient === 'function' && typeof p.arc === 'function') {
      const grad = p.createRadialGradient(cx, cz, 0.5, cx, cz, r);
      grad.addColorStop(0, colorIntern);
      grad.addColorStop(1, colorExtern);
      p.fillStyle = grad;
      p.beginPath();
      p.arc(cx, cz, r, 0, Math.PI * 2);
      p.fill();
    }
  },

  /** Defenses, fars de Perola/Pou, pings, criatures, indicador d'amenaça i cursor. */
  pintar() {
    const p = this.pintor;
    if (!p) return;
    const c = this.cella;
    p.clearRect(0, 0, this.llenc.width, this.llenc.height);
    if (this.pintorBase) p.drawImage(this.base, 0, 0);

    // Projectem els quatre cantons de la vista sobre el pla del sòl.
    const camera = this.ctx.serveis?.obtenir?.('motor')?.camera;
    if (camera?.isPerspectiveCamera && camera.position.y > 0) {
      const raig = this._raig ??= camera.position.clone();
      p.beginPath();
      for (let i = 0; i < 4; i++) {
        raig.set(i === 0 || i === 3 ? -1 : 1, i < 2 ? 1 : -1, 0).unproject(camera).sub(camera.position);
        if (raig.y >= 0) { p.beginPath(); break; }
        raig.multiplyScalar(-camera.position.y / raig.y).add(camera.position);
        if (i === 0) p.moveTo(raig.x * c, raig.z * c);
        else p.lineTo(raig.x * c, raig.z * c);
      }
      p.closePath();
      p.fillStyle = 'rgba(255,235,174,.10)';
      p.fill();
      p.lineWidth = 2;
      p.strokeStyle = '#ffe4a3';
      p.stroke();
    }

    // Far del Pou
    const pous = this.ctx.sales?.perTipus?.(SALA.POU) ?? [];
    for (const pou of pous) {
      const cPou = pou?.id ? this.ctx.sales?.centre?.(pou.id) : null;
      if (!cPou) continue;
      const px = cPou.x * c;
      const pz = cPou.z * c;
      this._pintarHalo(p, px, pz, c * 2.1, 'rgba(120, 215, 195, 0.28)', 'rgba(47, 143, 111, 0)');
    }

    // Perola amb batec càlid o d'alerta
    const perola = this.ctx.dades?.nivell?.perola;
    if (perola) {
      const cx = (perola.x + 0.5) * c;
      const cz = (perola.z + 0.5) * c;
      const enAlerta = this._alertaPerolaFins > this._temps;
      const pols = 0.5 + 0.5 * Math.sin(this._temps * (enAlerta ? 8 : 2.6));
      this._pintarHalo(
        p,
        cx,
        cz,
        c * (enAlerta ? 2.8 + pols * 1.1 : 2.2 + pols * 0.4),
        enAlerta ? 'rgba(255, 82, 56, 0.52)' : 'rgba(255, 178, 72, 0.34)',
        'rgba(123, 63, 160, 0)',
      );
      p.fillStyle = hex(COLOR_SALA.perola ?? COLOR_BANDOL[BANDOL.MONSTRES]);
      p.fillRect((perola.x - 1) * c + c, (perola.z - 1) * c + c, c * 2, c * 2);
      p.fillStyle = '#ffe5a3';
      p.fillRect(Math.round(cx - 2), Math.round(cz - 2), 4, 4);
    }

    // 1) Plànols pendents, portes i trampes (I9)
    for (const pl of obtenirPlanols(this.ctx)) this._pintarPlanol(p, pl);
    for (const porta of obtenirPortes(this.ctx)) this._pintarPorta(p, porta);
    for (const trampa of obtenirTrampes(this.ctx)) this._pintarTrampa(p, trampa);

    // 2) Criatures, invasors vius i indicador tàctic d'amenaça
    let hiHaAmenaca = false;
    for (const e of entitats(this.ctx)) {
      if (!Number.isFinite(e.x) || !Number.isFinite(e.z) || e.enMa) continue;
      const cat = e.categoria ?? CATEGORIA_DE_TIPUS[e.tipus];
      if (cat === CATEGORIA.TRAMPA || cat === CATEGORIA.PORTA) continue;
      if (e.tipus === ITEM.PLANOL) continue;
      if (cat === CATEGORIA.HEROI && !e.dades?.fugint && !e.dades?.estabornit) hiHaAmenaca = true;

      const cx = e.x * c;
      const cz = e.z * c;
      const color = colorEntitat(e);
      const radi = cat === CATEGORIA.DECORAT ? 3.2 : (cat === CATEGORIA.HEROI ? 4.4 : (cat === CATEGORIA.MONSTRE ? 3.6 : 1.5));

      if (typeof p.arc === 'function') {
        if (cat === CATEGORIA.HEROI || cat === CATEGORIA.DECORAT) {
          this._pintarHalo(p, cx, cz, radi * 2.2,
            cat === CATEGORIA.DECORAT ? 'rgba(255, 211, 107, 0.36)' : 'rgba(255, 92, 54, 0.36)',
            'rgba(0, 0, 0, 0)');
        }
        p.beginPath();
        p.arc(cx, cz, radi + 0.8, 0, Math.PI * 2);
        p.fillStyle = COLOR_CONTORN;
        p.fill();
        p.beginPath();
        p.arc(cx, cz, radi, 0, Math.PI * 2);
        p.fillStyle = color;
        p.fill();
      } else {
        const mida = cat === CATEGORIA.HEROI ? 5 : (cat === CATEGORIA.MONSTRE ? 4 : 3);
        const px = Math.round(cx - mida * 0.5);
        const pz = Math.round(cz - mida * 0.5);
        p.fillStyle = COLOR_CONTORN;
        p.fillRect(px - 1, pz - 1, mida + 2, mida + 2);
        p.fillStyle = color;
        p.fillRect(px, pz, mida, mida);
      }
    }
    this.arrel?.classList?.toggle?.('te-amenaca', hiHaAmenaca);

    // 3) Pings de radar animats
    if (typeof p.arc === 'function') {
      for (const ping of this.pings) {
        const frac = Math.min(1, ping.edat / ping.durada);
        const r = 2 + (ping.radiMax - 2) * (1 - (1 - frac) ** 2);
        p.save();
        p.globalAlpha = Math.max(0, 1 - frac);
        p.strokeStyle = ping.color;
        p.lineWidth = 1.6;
        p.beginPath();
        p.arc(ping.x * c, ping.z * c, r, 0, Math.PI * 2);
        p.stroke();
        p.restore();
      }
    }

    // 4) Cursor sobre casella
    if (this.cursor) {
      const cx = this.cursor.x * c;
      const cz = this.cursor.z * c;
      p.strokeStyle = COLOR_CURSOR;
      p.lineWidth = 1.2;
      p.strokeRect(cx + 0.6, cz + 0.6, c - 1.2, c - 1.2);
    }
  },

  _moureCamara(ev, ambPing = true) {
    if (!this.llenc || !this.amplada || !this.alcada) return;
    const rect = typeof this.llenc.getBoundingClientRect === 'function'
      ? this.llenc.getBoundingClientRect() : null;
    const ample = rect?.width || this.llenc.width;
    const alt = rect?.height || this.llenc.height;
    const x = Math.max(0, Math.min(this.amplada - 1,
      Math.floor(((ev.clientX - (rect?.left ?? 0)) / ample) * this.amplada)));
    const z = Math.max(0, Math.min(this.alcada - 1,
      Math.floor(((ev.clientY - (rect?.top ?? 0)) / alt) * this.alcada)));
    if (ambPing) this.afegirPing(x + 0.5, z + 0.5, '#f7ebd5', 10, 0.85);
    this.ctx.bus.emit(EV.CAMERA_ANAR, { x: x + 0.5, z: z + 0.5, suau: ambPing });
  },

  /** Un clic al minimapa demana a MOTOR que moga la càmera i mostra un ping curt. */
  clic(ev) {
    this._moureCamara(ev, true);
  },

  /** @param {number} dt */
  frame(dt) {
    this._temps = (this._temps ?? 0) + dt;
    if (this.pings?.length) {
      for (const ping of this.pings) ping.edat += dt;
      this.pings = this.pings.filter((ping) => ping.edat < ping.durada);
    }
    if (!this.pintor) return;
    const mobil = this.arrel?.parentElement?.dataset?.mobil;
    if (mobil && mobil !== 'mapa') return;
    if (!mobil && this.arrel?.classList?.contains?.('obert') === false) return;
    if (this.arrel?.parentElement?.classList?.contains('fets-menu-obert')) return;
    const actiu = this.pings.length > 0 || this._alertaPerolaFins > this._temps;
    this.acumulat = (this.acumulat ?? 0) + dt;
    if (this.acumulat < (actiu ? PERIODE_ACTIU : PERIODE_ENTITATS)) return;
    this.acumulat = 0;
    this.pintarBase();
    this.pintar();
  },
};

export { obtenirTrampes, obtenirPortes, obtenirPlanols };
export default modul;
