/**
 * Sintetitzador WebAudio (FETS · L5).
 * ------------------------------------
 * Motor d'àudio compartit: crea l'AudioContext en el PRIMER gest de l'usuari
 * (el botó Jugar de L4 crida `so.desbloquejar()`), muntar els tres busos
 * (mestre / música / efectes) i oferix els instruments del contracte:
 * dolçaina, tabalet, campana del Micalet, baix, metalls i explosions.
 *
 * És l'ÚNIC mòdul que registra el servei 'so'. `efectes.js` i `musica.js`
 * el MUTEN amb Object.assign per a afegir-hi `reproduir()` i `musica()`.
 * Si el navegador no té WebAudio, tots els mètodes fan no-op silenciosament:
 * el joc continua sense so però no es trenca.
 *
 * Cap melodia coneguda, cap sample extern, cap xarxa: tot és sintetitzat.
 */
import { EV, VERSIO_CONTRACTE } from '../../nucli/contracte.js';

/** Conversió de nota MIDI a freqüència (la 69 és el la de 440 Hz). */
export function freq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/** Parcials inharmònics de la campana: cap relació harmònica exacta. */
const PARCIALS_CAMPANA = Object.freeze([1, 2.01, 2.41, 3.03, 4.17, 5.43, 6.79]);
/** Vibrato de la dolçaina, entre 5 i 6 Hz com demana el contracte. */
const VIBRATO_HZ = 5.5;
/** Passabanda de la dolçaina, dins de la franja 1-3 kHz. */
const DOLCAINA_BANDA = 1900;

// Veus de la partitura. Cada sèrie dona el pes dels harmònics a partir del fonamental.
// Els efectes de joc mantenen els instruments i els nivells de sempre.
const TIMBRES = {
  corda:    { parcials: [1, .49, .24, .08, .11, .04], atac: .007, tall: 2650, final: 680, cua: .30 },
  acordio:  { parcials: [1, .46, .29, .12, .07], atac: .055, tall: 1640, final: 1150, cua: .15 },
  dolcaina: { parcials: [1, .33, .45, .17, .14, .06], atac: .036, tall: 1820, final: 1260, cua: .13 },
  metall:   { parcials: [1, .67, .34, .18, .08], atac: .061, tall: 1480, final: 860, cua: .19 },
  baix:     { parcials: [1, .31, .12, .04], atac: .018, tall: 490, final: 215, cua: .14 },
  coixi:    { parcials: [1, .22, .09, .03], atac: .34, tall: 980, final: 640, cua: .46 },
};

export class MotorSo {
  /** @param {object} ctx */
  constructor(ctx) {
    this.ctx = ctx;
    this.audio = null;
    this.mestre = null;
    this.busMusica = null;
    this.busEfectes = null;
    this.sorollBuffer = null;
    this.volums = { mestre: 0.9, musica: 0.7, efectes: 0.9 };
  }

  /** Crea (o reprén) l'AudioContext. S'ha de cridar dins d'un gest humà. */
  desbloquejar() {
    if (this.audio) {
      if (this.audio.state === 'suspended') this.audio.resume?.();
      return this.audio;
    }
    const Ctor = typeof window !== 'undefined'
      ? (window.AudioContext || window.webkitAudioContext) : null;
    if (!Ctor) return null;
    try {
      this.audio = new Ctor();
      this.mestre = this.audio.createGain();
      this.busMusica = this.audio.createGain();
      this.busEfectes = this.audio.createGain();
      this.mestre.connect(this.audio.destination);
      this.busMusica.connect(this.mestre);
      this.busEfectes.connect(this.mestre);
      for (const tipus of Object.keys(this.volums)) this.volum(tipus, this.volums[tipus]);
      this.sorollBuffer = this._crearSoroll();
      if (this.audio.state === 'suspended') this.audio.resume?.();
    } catch (err) {
      this.ctx.log?.('contingut.so', 'WebAudio no disponible', err?.message ?? err);
      this.audio = null;
    }
    return this.audio;
  }

  /** @returns {number} temps actual de l'AudioContext (0 si no n'hi ha). */
  ara() {
    return this.audio ? this.audio.currentTime : 0;
  }

  /** Volum d'un bus. `tipus`: mestre | musica | efectes. */
  volum(tipus, valor) {
    const v = Math.max(0, Math.min(1, Number(valor)));
    if (!Number.isFinite(v)) return;
    if (!(tipus in this.volums)) return;
    this.volums[tipus] = v;
    const node = tipus === 'mestre' ? this.mestre
      : tipus === 'musica' ? this.busMusica : this.busEfectes;
    if (node?.gain) node.gain.setTargetAtTime(v, this.ara(), 0.02);
  }

  /** Buffer de soroll blanc de dos segons, reutilitzat per a tots els cops. */
  _crearSoroll() {
    const a = this.audio;
    const buffer = a.createBuffer(1, Math.floor(a.sampleRate * 2), a.sampleRate);
    const dades = buffer.getChannelData(0);
    // Math.random és deliberat: el soroll d'àudio no ha de consumir l'atzar
    // amb llavor del joc (això podria alterar la simulació determinista).
    for (let i = 0; i < dades.length; i++) dades[i] = Math.random() * 2 - 1;
    return buffer;
  }

  /** Destí amb panoràmica opcional; torna el node on connectar la veu. */
  _canal(desti, pan) {
    const a = this.audio;
    const base = desti ?? this.busEfectes;
    if (!a || !base) return null;
    const p = Math.max(-1, Math.min(1, Number(pan) || 0));
    if (!p || typeof a.createStereoPanner !== 'function') return base;
    const node = a.createStereoPanner();
    node.pan.value = p;
    node.connect(base);
    return node;
  }

  /** Envolupant ADSR simple sobre un GainNode. */
  _envolupant(inici, durada, pic, atac, alliberament, continu = false) {
    const g = this.audio.createGain();
    const t0 = Math.max(inici, this.ara());
    const fi = t0 + Math.max(0.01, durada);
    const a = Math.min(atac, durada * 0.5);
    const r = Math.min(alliberament, durada * 0.8);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(Math.max(0.0001, pic), t0 + a);
    const sostingut = Math.max(0.0001, pic * 0.75);
    if (continu) g.gain.linearRampToValueAtTime(sostingut, Math.max(t0 + a, fi - r));
    else g.gain.setValueAtTime(sostingut, Math.max(t0 + a, fi - r));
    g.gain.exponentialRampToValueAtTime(0.0001, fi);
    return { node: g, t0, fi };
  }

  /** Un to qualsevol amb oscil·lador, filtre opcional i vibrato opcional. */
  to(opcions = {}) {
    const a = this.audio;
    if (!a) return;
    const canal = this._canal(opcions.desti, opcions.pan);
    if (!canal) return;
    const inici = Math.max(opcions.inici ?? this.ara(), this.ara());
    const durada = opcions.durada ?? 0.3;
    const osc = a.createOscillator();
    osc.type = opcions.forma ?? 'sine';
    osc.frequency.setValueAtTime(opcions.freq ?? 440, inici);
    if (opcions.freqFinal) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, opcions.freqFinal), inici + durada);
    }
    let eixida = osc;
    if (opcions.filtre) {
      const biquad = a.createBiquadFilter();
      biquad.type = opcions.filtre;
      biquad.frequency.value = opcions.filtreFreq ?? 1200;
      biquad.Q.value = opcions.Q ?? 1;
      osc.connect(biquad);
      eixida = biquad;
    }
    if (opcions.vibrato) {
      const lfo = a.createOscillator();
      const profunditat = a.createGain();
      lfo.frequency.value = VIBRATO_HZ;
      profunditat.gain.value = opcions.vibrato;
      lfo.connect(profunditat);
      profunditat.connect(osc.detune);
      lfo.start(inici);
      lfo.stop(inici + durada + 0.05);
    }
    const env = this._envolupant(inici, durada, opcions.volum ?? 0.2,
      opcions.atac ?? 0.012, opcions.alliberament ?? 0.12, opcions.continu);
    eixida.connect(env.node);
    env.node.connect(canal);
    osc.start(inici);
    osc.stop(env.fi + 0.02);
    osc.onended = () => { try { env.node.disconnect(); } catch { /* ja desconnectat */ } };
  }

  /** Soroll filtrat genèric (cops, explosions, aire). */
  soroll(opcions = {}) {
    const a = this.audio;
    if (!a || !this.sorollBuffer) return;
    const canal = this._canal(opcions.desti, opcions.pan);
    if (!canal) return;
    const inici = Math.max(opcions.inici ?? this.ara(), this.ara());
    const durada = opcions.durada ?? 0.15;
    const font = a.createBufferSource();
    font.buffer = this.sorollBuffer;
    font.loop = true;
    const biquad = a.createBiquadFilter();
    biquad.type = opcions.filtre ?? 'bandpass';
    biquad.frequency.setValueAtTime(opcions.freq ?? 600, inici);
    if (opcions.freqFinal) {
      biquad.frequency.exponentialRampToValueAtTime(Math.max(20, opcions.freqFinal), inici + durada);
    }
    biquad.Q.value = opcions.Q ?? 0.9;
    const env = this._envolupant(inici, durada, opcions.volum ?? 0.2,
      opcions.atac ?? 0.004, opcions.alliberament ?? durada * 0.8, opcions.continu);
    font.connect(biquad);
    biquad.connect(env.node);
    env.node.connect(canal);
    font.start(inici);
    font.stop(env.fi + 0.02);
    font.onended = () => { try { env.node.disconnect(); } catch { /* ja desconnectat */ } };
  }

  /** Un sol oscil·lador per veu. Les ones es compartixen entre notes del mateix context. */
  veuMusical(instrument, { freq, inici, durada, volum, desti, pan = 0 }) {
    const a = this.audio;
    if (!a) return;
    const timbre = TIMBRES[instrument];
    this._ones ??= new Map();
    if (!this._ones.has(instrument)) {
      const pesos = Float32Array.of(0, ...timbre.parcials);
      this._ones.set(instrument, a.createPeriodicWave(new Float32Array(pesos.length), pesos));
    }
    const t = Math.max(a.currentTime, inici);
    const pic = t + Math.min(timbre.atac, durada * .45);
    const fi = t + durada + timbre.cua;
    const veu = a.createOscillator();
    veu.setPeriodicWave(this._ones.get(instrument));
    veu.frequency.value = freq;
    // La canya agafa aire després de l'atac. Les notes de pas queden netes.
    if (instrument === 'dolcaina' && durada > .28) {
      const vibrato = a.createOscillator();
      vibrato.frequency.value = VIBRATO_HZ;
      const fondaria = a.createGain();
      fondaria.gain.setValueAtTime(0, t + .10);
      fondaria.gain.linearRampToValueAtTime(6, t + .27);
      vibrato.connect(fondaria).connect(veu.detune);
      vibrato.start(t);
      vibrato.stop(fi);
    }
    const filtre = a.createBiquadFilter();
    filtre.type = 'lowpass';
    filtre.Q.value = .62;
    filtre.frequency.setValueAtTime(timbre.tall, t);
    filtre.frequency.exponentialRampToValueAtTime(timbre.final, t + durada);
    const nivell = a.createGain();
    const guany = nivell.gain;
    guany.setValueAtTime(0, t);
    guany.linearRampToValueAtTime(volum, pic);
    const sostingut = instrument === 'corda' ? .14 : instrument === 'baix' ? .58 : .82;
    guany.exponentialRampToValueAtTime(volum * sostingut, t + durada);
    guany.exponentialRampToValueAtTime(.0001, fi - .012);
    guany.linearRampToValueAtTime(0, fi);
    const canal = this._canal(desti, pan);
    veu.connect(filtre).connect(nivell).connect(canal);
    veu.onended = () => {
      nivell.disconnect();
      if (canal !== desti) canal.disconnect();
    };
    veu.start(t);
    veu.stop(fi);
  }

  /** Pell greu al centre, colps més aguts a la vora i repics de baqueta. */
  tabaletMusical({ inici, accent, desti }) {
    const fort = accent >= 3;
    const volum = [0, .029, .061, .104, .139][accent];
    this.to({
      inici, desti, continu: true, volum, freq: fort ? 156 : 235, freqFinal: fort ? 78 : 154,
      durada: fort ? .19 : .105, atac: .004, alliberament: .15,
    });
    this.soroll({
      inici, desti, continu: true, volum: volum * (fort ? .42 : .95), filtre: 'bandpass',
      freq: fort ? 930 : 1720, freqFinal: 590, Q: .82, durada: .105, atac: .003,
    });
  }

  /** DOLÇAINA: dent de serra + passabanda 1-3 kHz + vibrato 5-6 Hz + aire. */
  dolcaina(opcions = {}) {
    this.to(Object.assign({
      forma: 'sawtooth', filtre: 'bandpass', filtreFreq: DOLCAINA_BANDA, Q: 2.6,
      vibrato: 14, atac: 0.035, alliberament: 0.14,
    }, opcions));
    this.soroll({
      filtre: 'highpass', freq: 2200, volum: (opcions.volum ?? 0.18) * 0.14,
      durada: opcions.durada ?? 0.3, inici: opcions.inici, pan: opcions.pan,
      desti: opcions.desti, atac: 0.03,
    });
  }

  /** TABALET: soroll filtrat d'atac molt sec. */
  tabalet(opcions = {}) {
    this.soroll(Object.assign({
      filtre: 'bandpass', freq: 260, freqFinal: 120, Q: 1.4,
      durada: 0.13, volum: 0.3, atac: 0.002, alliberament: 0.1,
    }, opcions));
    this.to(Object.assign({
      forma: 'sine', freq: 120, freqFinal: 70, durada: 0.1, volum: 0.12,
      atac: 0.002, alliberament: 0.08,
    }, { inici: opcions.inici, pan: opcions.pan, desti: opcions.desti }));
  }

  /** CAMPANA DEL MICALET: parcials inharmònics amb decays llargs. */
  campana(opcions = {}) {
    const a = this.audio;
    if (!a) return;
    const base = opcions.freq ?? 233;
    const durada = opcions.durada ?? 3.4;
    PARCIALS_CAMPANA.forEach((ratio, i) => {
      this.to({
        forma: 'sine', freq: base * ratio, freqFinal: base * ratio * 0.998,
        durada: durada * (1 - i * 0.09), volum: (opcions.volum ?? 0.22) / (1 + i * 0.8),
        atac: 0.006, alliberament: durada * 0.8,
        inici: opcions.inici, pan: (opcions.pan ?? 0) + (i - 3) * 0.03,
        desti: opcions.desti,
      });
    });
  }

  /** BAIX: triangle càlid per a la base harmònica. */
  baix(opcions = {}) {
    this.to(Object.assign({
      forma: 'triangle', filtre: 'lowpass', filtreFreq: 480, Q: 0.7,
      durada: 0.4, volum: 0.17, atac: 0.02, alliberament: 0.16,
    }, opcions));
  }

  /** METALLS SINTÈTICS: quadrat amb ressonància metàl·lica. */
  metall(opcions = {}) {
    this.to(Object.assign({
      forma: 'square', filtre: 'bandpass', filtreFreq: 1450, Q: 5,
      durada: 0.5, volum: 0.12, atac: 0.008, alliberament: 0.3,
    }, opcions));
  }

  /** EXPLOSIÓ: soroll greu amb caiguda de freqüència. */
  explosio(opcions = {}) {
    this.soroll(Object.assign({
      filtre: 'lowpass', freq: 900, freqFinal: 70, Q: 0.6,
      durada: 0.85, volum: 0.42, atac: 0.004, alliberament: 0.7,
    }, opcions));
  }
}

const modul = {
  id: 'contingut.so.sintetitzador',
  contracte: VERSIO_CONTRACTE,

  /** @param {object} ctx */
  init(ctx) {
    this.ctx = ctx;
    this.motor = new MotorSo(ctx);
    const servei = {
      motor: this.motor,
      desbloquejar: () => this.motor.desbloquejar(),
      volum: (tipus, valor) => this.motor.volum(tipus, valor),
      reproduir: () => {},   // el muta efectes.js
      musica: () => {},      // el muta musica.js
    };
    this.servei = servei;
    ctx.serveis.registrar('so', servei);
    // Xarxa de seguretat: si el botó Jugar no ha cridat desbloquejar(), ho fem ací.
    ctx.bus.on(EV.JOC_INICI, () => this.motor.desbloquejar());
  },
};

export default modul;
