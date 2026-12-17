/**
 * efectes_ui.js — Capa d'efectes especials 2D i atmosfera nocturna d'UI.
 * ------------------------------------------------------------------------
 * Pinta espurnes de torxa suaus sobre menús/mapes oberts i dispara traques o
 * polsos de vinyeta quan arriben esdeveniments del joc (`EV.*`), respectant
 * `prefers-reduced-motion: reduce` i sense dependències externes.
 */
import { EV, VERSIO_CONTRACTE } from '../../nucli/contracte.js';

const PALETA_ESPURNES = Object.freeze(['#ffae42', '#ffd98a', '#c98cff', '#ff7b3b']);
const PALETA_FESTA = Object.freeze(['#ffd966', '#ff8a1f', '#d48cff', '#9ef0a8', '#fff2bd']);

/** Crea una partícula d'atmosfera o de ràfega festiva. */
export function crearParticula(ample = 1280, alt = 720, opcions = {}) {
  const festa = !!opcions.festa;
  const ambient = !!opcions.ambient;
  const paleta = festa ? PALETA_FESTA : PALETA_ESPURNES;
  const color = opcions.color ?? paleta[Math.floor(Math.random() * paleta.length)];
  const x = Number.isFinite(opcions.x) ? opcions.x : Math.random() * ample;
  const y = Number.isFinite(opcions.y) ? opcions.y : (ambient ? Math.random() * alt : alt * (0.45 + Math.random() * 0.45));
  const angle = Math.random() * Math.PI * 2;
  const velocitat = ambient ? (8 + Math.random() * 14) : (festa ? (90 + Math.random() * 210) : (35 + Math.random() * 95));
  return {
    x,
    y,
    vx: ambient ? (Math.random() - 0.5) * 14 : Math.cos(angle) * velocitat,
    vy: ambient ? -(10 + Math.random() * 18) : (Math.sin(angle) * velocitat - (festa ? 85 : 40)),
    radi: ambient ? (1.4 + Math.random() * 2.2) : (2.1 + Math.random() * 3.1),
    edat: 0,
    vida: ambient ? (4.5 + Math.random() * 4.5) : (festa ? (1.4 + Math.random() * 1.1) : (0.9 + Math.random() * 0.9)),
    fase: Math.random() * Math.PI * 2,
    gravetat: ambient ? 0 : (festa ? 140 : 48),
    color,
    ambient,
  };
}

const modul = {
  id: 'contingut.ui.efectes_ui',
  contracte: VERSIO_CONTRACTE,

  /** @param {object} ctx */
  init(ctx) {
    this.ctx = ctx;
    this.doc = ctx?.doc ?? (typeof document !== 'undefined' ? document : null);
    this.win = typeof window !== 'undefined' ? window : null;
    this.particules = [];
    this.vinyetaTipus = null;
    this._vinyetaRestant = 0;
    this._senseMoviment = !!this.win?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

    ctx?.bus?.on?.(EV.ONADA_INICI, () => {
      this.activarVinyeta('onada', 1.8);
      this.llancarRafega(18);
    });
    ctx?.bus?.on?.(EV.ALERTA, (d) => {
      if (d?.tipus === 'perola' || d?.tipus === 'atac') {
        this.activarVinyeta('perill', 1.15);
      }
    });
    ctx?.bus?.on?.(EV.RECERCA_COMPLETA, () => {
      this.llancarRafega(22, { color: '#c98cff' });
    });
    ctx?.bus?.on?.(EV.CRIATURA_ARRIBA, (d) => {
      if (d?.primera) this.llancarRafega(20, { color: '#ffd98a' });
    });
    ctx?.bus?.on?.(EV.JOC_FI, (d) => {
      if (d?.resultat === 'victoria') {
        this.activarVinyeta('onada', 2.2);
        this.llancarRafega(60, { festa: true });
      }
    });

    const ui = this.doc?.getElementById?.('ui') ?? null;
    if (!ui || !this.doc?.createElement) return;

    const vinyeta = this.doc.createElement('div');
    vinyeta.id = 'fets-fx-vinyeta';
    vinyeta.className = 'fets-fx-vinyeta';
    vinyeta.setAttribute('aria-hidden', 'true');

    const capa = this.doc.createElement('div');
    capa.id = 'fets-fx-capa';
    capa.className = 'fets-fx-capa';
    capa.setAttribute('aria-hidden', 'true');

    const llenc = this.doc.createElement('canvas');
    llenc.id = 'fets-fx-llenc';
    llenc.className = 'fets-fx-llenc';
    capa.appendChild(llenc);

    ui.appendChild(vinyeta);
    ui.appendChild(capa);

    this.ui = ui;
    this.vinyeta = vinyeta;
    this.capa = capa;
    this.llenc = llenc;
    this.pintor = typeof llenc.getContext === 'function' ? llenc.getContext('2d') : null;
    this._ajustarMida();
    this._onResize = () => this._ajustarMida();
    this.win?.addEventListener?.('resize', this._onResize, { passive: true });
  },

  _ajustarMida() {
    if (!this.llenc) return;
    const w = Math.max(320, this.win?.innerWidth || 1280);
    const h = Math.max(240, this.win?.innerHeight || 720);
    if (this.llenc.width !== w) this.llenc.width = w;
    if (this.llenc.height !== h) this.llenc.height = h;
  },

  /** Activa temporalment una vinyeta d'esdeveniment als marges de pantalla. */
  activarVinyeta(tipus, durada = 1.4) {
    this.vinyetaTipus = tipus;
    this._vinyetaRestant = Math.max(this._vinyetaRestant, durada);
    if (!this.vinyeta?.classList) return;
    this.vinyeta.classList.remove('fets-fx-vinyeta--onada', 'fets-fx-vinyeta--perill');
    if (tipus === 'onada') this.vinyeta.classList.add('fets-fx-vinyeta--onada');
    if (tipus === 'perill') this.vinyeta.classList.add('fets-fx-vinyeta--perill');
  },

  /** Afig una ràfega controlada d'espurnes al llenç 2D. */
  llancarRafega(quantitat = 18, opcions = {}) {
    if (this._senseMoviment) return;
    const w = this.llenc?.width || this.win?.innerWidth || 1280;
    const h = this.llenc?.height || this.win?.innerHeight || 720;
    const x = Number.isFinite(opcions.x) ? opcions.x : w * (0.28 + Math.random() * 0.44);
    const y = Number.isFinite(opcions.y) ? opcions.y : h * (opcions.festa ? 0.36 : 0.48);
    const cap = Math.min(quantitat, 80);
    for (let i = 0; i < cap; i++) {
      this.particules.push(crearParticula(w, h, { ...opcions, x, y, ambient: false }));
    }
    if (this.particules.length > 120) {
      this.particules.splice(0, this.particules.length - 120);
    }
  },

  _pantallaOberta() {
    const pantalla = this.doc?.getElementById?.('fets-pantalla');
    return !!pantalla?.classList?.contains?.('oberta');
  },

  /** @param {number} dt */
  frame(dt) {
    if (this._vinyetaRestant > 0) {
      this._vinyetaRestant -= dt;
      if (this._vinyetaRestant <= 0) {
        this._vinyetaRestant = 0;
        this.vinyetaTipus = null;
        this.vinyeta?.classList?.remove('fets-fx-vinyeta--onada', 'fets-fx-vinyeta--perill');
      }
    }

    if (this._senseMoviment) return;
    const w = this.llenc?.width || this.win?.innerWidth || 1280;
    const h = this.llenc?.height || this.win?.innerHeight || 720;
    const maxAmbients = w <= 620 ? 14 : 28;
    if (this._pantallaOberta()) {
      const actuals = this.particules.filter((pt) => pt.ambient).length;
      if (actuals < maxAmbients && Math.random() < Math.min(1, dt * 6)) {
        this.particules.push(crearParticula(w, h, { ambient: true }));
      }
    }

    if (this.particules.length) {
      for (const pt of this.particules) {
        pt.edat += dt;
        pt.vy += pt.gravetat * dt;
        pt.x += (pt.vx + (pt.ambient ? Math.sin(pt.edat * 1.4 + pt.fase) * 8 : 0)) * dt;
        pt.y += pt.vy * dt;
      }
      this.particules = this.particules.filter((pt) => pt.edat < pt.vida && pt.y > -24 && pt.y < h + 24);
    }

    const p = this.pintor;
    if (!p || !this.llenc) return;
    p.clearRect(0, 0, this.llenc.width, this.llenc.height);
    if (!this.particules.length) return;

    p.save();
    for (const pt of this.particules) {
      const k = pt.edat / pt.vida;
      const alfa = pt.ambient
        ? Math.sin(k * Math.PI) * 0.62
        : Math.max(0, 1 - k * k) * 0.92;
      if (alfa <= 0.01) continue;
      p.globalAlpha = alfa;
      if (typeof p.createRadialGradient === 'function' && typeof p.arc === 'function') {
        const halo = p.createRadialGradient(pt.x, pt.y, 0.2, pt.x, pt.y, pt.radi * 3.1);
        halo.addColorStop(0, '#fff7dc');
        halo.addColorStop(0.35, pt.color);
        halo.addColorStop(1, 'rgba(0,0,0,0)');
        p.fillStyle = halo;
        p.beginPath();
        p.arc(pt.x, pt.y, pt.radi * 3.1, 0, Math.PI * 2);
        p.fill();
      } else {
        p.fillStyle = pt.color;
        p.fillRect(pt.x - pt.radi, pt.y - pt.radi, pt.radi * 2, pt.radi * 2);
      }
    }
    p.restore();
  },
};

export default modul;
