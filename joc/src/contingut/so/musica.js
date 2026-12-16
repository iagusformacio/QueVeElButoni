/**
 * Música de FETS · pistes de fitxer + seqüenciador WebAudio.
 * ---------------------------------------------------------
 * `menu`, `intro_joc`, `mapa` i `festa` són MP3 originals; `calma`, `combat`,
 * `entrada_mora` i `crema` continuen sent seqüències sintetitzades. Els fitxers
 * passen per un guany de pista connectat al bus `musica`, així M i el volum
 * global continuen actuant igual que amb el seqüenciador.
 *
 * Les transicions fonen les capes durant 0,8 s. Un fitxer nou es descarrega i
 * descodifica en segon pla; mentrestant, si n'hi havia, la seqüència anterior
 * continua programant-se. Els canvis ràpids es cancel·len amb un token.
 */
import { EV, MUSICA, VERSIO_CONTRACTE } from '../../nucli/contracte.js';
import { freq } from './sintetitzador.js';

/** Fos d'entrada/eixida en segons. */
const FOS = 0.8;
/** Antelació amb què es programen les notes. */
const HORITZO = 0.25;
/** Guany de cada capa abans del bus 'musica'. */
const GUANY_PISTA = 0.5;
/** Màxim de passos programats en un sol frame. */
const PASSOS_PER_FRAME = 16;

/** URL estable dins del paquet del joc (també funciona en una subcarpeta web). */
export function urlAudioMusica(nomFitxer) {
  return new URL(`../../../recursos/so/musica/${nomFitxer}`, import.meta.url).href;
}

/**
 * Cada pista de seqüenciador: tempo, instrument melòdic i arrays d'un pas per
 * corxera. Les pistes de fitxer poden conservar arrays com a reserva offline.
 */
const PISTES = Object.freeze({
  // «Al Micalet, de nit». Si el MP3 no es pot llegir, conserva la melodia antiga.
  menu: {
    fitxer: 'butoni_04_menu.mp3', bucle: true, reserva: 'menu',
    tempo: 82, ins: 'dolcaina', campanes: [0, 8],
    mel: [74, null, 72, 70, 69, null, 67, null, 66, null, 67, 69, 70, null, 69, null],
    baix: [38, null, null, null, 36, null, null, null, 34, null, null, null, 38, null, null, null],
    perc: [2, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
  },
  // La introducció V-13, una sola volta.
  intro_joc: { fitxer: 'butoni_01_intro_joc.mp3', bucle: false, reserva: 'calma' },
  // Retorn al mapa entre nivells, una sola volta.
  mapa: { fitxer: 'butoni_02_entre_nivells.mp3', bucle: false, reserva: 'calma' },
  // Festa de victòria fora del Micalet, una sola volta.
  festa: { fitxer: 'butoni_03_tornada_festa.mp3', bucle: false, reserva: 'crema' },
  // «Nit de Tots Sants» — molt espaiada, quasi sense percussió.
  calma: {
    tempo: 74, ins: 'dolcaina',
    mel: [62, null, null, null, 66, null, 67, null, 69, null, null, null, 67, null, 66, null],
    baix: [31, null, null, null, null, null, null, null, 34, null, null, null, null, null, null, null],
    perc: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
  },
  // «Truc o tracte» — ràpida i entretallada per a les onades.
  combat: {
    tempo: 136, ins: 'dolcaina',
    mel: [62, 65, 66, 62, 69, 67, 66, 65, 62, 65, 66, 70, 69, 66, 65, 63],
    baix: [38, null, 38, null, 36, null, 36, null, 34, null, 34, null, 38, null, 36, null],
    perc: [2, 0, 1, 0, 2, 0, 1, 1, 2, 0, 1, 0, 2, 1, 1, 1],
  },
  // «L'Entrada» — marxa mora: metalls, baix altern i tabalet marcat.
  entrada_mora: {
    tempo: 112, ins: 'metall',
    mel: [66, 67, 69, 70, 69, 67, 66, null, 66, 67, 69, 72, 70, 69, 67, 66],
    baix: [38, null, 38, null, 41, null, 41, null, 36, null, 36, null, 38, null, 38, null],
    perc: [2, 0, 1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 1, 1, 1],
  },
  // «La Cremà» — es conserva per al final del Micalet.
  crema: {
    tempo: 128, ins: 'dolcaina',
    mel: [69, 71, 73, 76, 74, 73, 71, 69, 67, 69, 71, 73, 76, 74, 73, 71],
    baix: [41, null, null, null, 38, null, null, null, 36, null, null, null, 43, null, null, null],
    perc: [2, 0, 1, 1, 2, 0, 1, 1, 2, 0, 1, 1, 2, 2, 1, 1],
  },
});

const modul = {
  id: 'contingut.so.musica',
  contracte: VERSIO_CONTRACTE,

  /** @param {object} ctx */
  init(ctx) {
    this.ctx = ctx;
    this.servei = ctx.serveis.obtenir('so');
    if (!this.servei) return;
    this.motor = this.servei.motor;
    this.pista = null;                 // pista demanada
    this._seqPista = null;             // seqüenciador que encara està sonant
    this.capa = null;
    this.capaFitxer = null;
    this._fitxersActius = new Set();
    this._buffers = new Map();
    this._buffersPendents = new Map();
    this._canvi = 0;
    this._fitxerIntentatToken = -1;
    this.pas = 0;
    this.seguent = 0;
    this.pasDuracio = 0.2;
    this.silenciat = false;
    this._volumMusica = null;
    Object.assign(this.servei, {
      musica: (pista) => this.posar(pista),
      alternarMusica: () => this.alternar(),
      musicaSilenciada: () => this.silenciat,
    });
    ctx.bus.on(EV.MUSICA, (dades) => this.posar(dades?.pista));

    // La primera pantalla és el menú. Deixem la pista pendent fins al primer
    // gest que desbloquege WebAudio; una URL ?jugar entra directament al nivell.
    const cerca = typeof location !== 'undefined' ? location.search : '';
    const params = new URLSearchParams(cerca);
    // #8 · La música no arranca fins que la persona toca alguna cosa (navegadors).
    if (!params.has('jugar') && !params.has('intro')) {
      this._esperarGest();
    } else {
      this._enganxarDesbloqueigAudio();
    }
  },

  /** #8 · Les pistes demanades abans del primer gest es guarden i s'arrenquen en ell. */
  _esperarGest() {
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
      this.posar('menu');
      return;
    }
    this._esperantGest = true;
    this._pistaPendent = 'menu';
    const gestos = ['pointerdown', 'keydown', 'touchstart', 'click'];
    const gest = (ev) => {
      if (ev?.type === 'keydown' && ev.repeat) return;
      for (const tipus of gestos) window.removeEventListener(tipus, gest, true);
      this._esperantGest = false;
      try { this.servei?.desbloquejar?.(); } catch { /* sense àudio */ }
      try { this.motor?.audio?.resume?.(); } catch { /* sense àudio */ }
      this.posar(this._pistaPendent ?? 'menu');
    };
    for (const tipus of gestos) {
      window.addEventListener(tipus, gest, { capture: true, passive: true });
    }
  },

  /** En ?jugar / ?intro garanteix que el primer gest òbriga WebAudio i active la pista pendent. */
  _enganxarDesbloqueigAudio() {
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
    if (this._gestAudioEnganxat) return;
    this._gestAudioEnganxat = true;
    const gestos = ['pointerdown', 'keydown', 'touchstart', 'click'];
    const despertar = (ev) => {
      if (ev?.type === 'keydown' && ev.repeat) return;
      try { this.servei?.desbloquejar?.(); } catch { /* sense àudio */ }
      try { this.motor?.audio?.resume?.(); } catch { /* sense àudio */ }
      if (this.pista && this.motor?.audio) this.posar(this.pista);
      if (this.motor?.audio && this.motor.audio.state !== 'suspended') {
        for (const tipus of gestos) window.removeEventListener(tipus, despertar, true);
        this._gestAudioEnganxat = false;
      }
    };
    for (const tipus of gestos) {
      window.addEventListener(tipus, despertar, { capture: true, passive: true });
    }
  },

  /** Silencia o torna la música (tecla M), sense perdre el compàs. */
  alternar() {
    this.silenciat = !this.silenciat;
    if (!this.silenciat) {
      try { this.servei?.desbloquejar?.(); } catch { /* sense àudio */ }
      try { this.motor?.audio?.resume?.(); } catch { /* sense àudio */ }
    }
    const s = this.servei;
    if (s?.volum) {
      if (this.silenciat) {
        this._volumMusica = this._volumMusica ?? (this.motor?.volums?.musica ?? 0.7);
        s.volum('musica', 0);
      } else {
        s.volum('musica', this._volumMusica ?? 0.7);
        this._volumMusica = null;
      }
    }
    return this.silenciat;
  },

  /** Canvia de pista; null/undefined o un nom desconegut fon cap a silenci. */
  posar(nom) {
    const pista = (typeof nom === 'string' && Object.hasOwn(PISTES, nom)) ? nom : null;
    if (this._esperantGest) { this._pistaPendent = pista; return; }
    if (this.motor?.audio?.state === 'suspended') {
      try { this.motor.audio.resume?.(); } catch { /* sense àudio */ }
    }
    if (pista === this.pista) {
      if (!pista) return;
      const pActual = PISTES[pista];
      const estaSonant = pActual.fitxer
        ? (!!this.capaFitxer || this._fitxerIntentatToken === this._canvi)
        : !!this.capa;
      if (estaSonant || !this.motor?.audio) return;
      if (pActual.fitxer) this._prepararFitxer(pista, this._canvi);
      else this._activarSeq(pista);
      return;
    }
    this.pista = pista;
    this._canvi += 1;
    const token = this._canvi;
    this._fitxerIntentatToken = -1;
    this.pas = 0;

    if (!pista) {
      this._seqPista = null;
      this._fundir(null);
      this._fondreFitxers();
      return;
    }

    const p = PISTES[pista];
    if (p.fitxer) {
      // No parem la seqüència vella fins que el fitxer nou estiga descodificat:
      // així no hi ha un tall sec mentre arriba de la caché o de la xarxa.
      if (this.motor?.audio) this._prepararFitxer(pista, token);
      return;
    }
    this._activarSeq(pista);
    this._fondreFitxers();
  },

  /** Inicia (o deixa pendent) una pista sintetitzada. */
  _activarSeq(nom) {
    const p = PISTES[nom];
    if (!p?.mel?.length) return;
    this._seqPista = nom;
    this.pas = 0;
    this.pasDuracio = 60 / p.tempo / 2;
    const a = this.motor?.audio;
    if (!a || !this.motor?.busMusica) return;
    const anterior = this.capa;
    const capa = a.createGain();
    capa.gain.setValueAtTime(0.0001, a.currentTime);
    capa.connect(this.motor.busMusica);
    capa.gain.linearRampToValueAtTime(GUANY_PISTA, a.currentTime + FOS);
    this.capa = capa;
    if (anterior) this._fundir(anterior);
    this.seguent = this.motor.ara() + 0.06;
  },

  /** Carrega i descodifica un MP3 una sola volta per URL. */
  _carregarBuffer(nom) {
    const fitxer = PISTES[nom]?.fitxer;
    if (!fitxer) return Promise.reject(new Error(`la pista ${nom} no és un fitxer`));
    const url = urlAudioMusica(fitxer);
    if (this._buffers.has(url)) return Promise.resolve(this._buffers.get(url));
    if (this._buffersPendents.has(url)) return this._buffersPendents.get(url);
    const a = this.motor?.audio;
    if (!a?.decodeAudioData) return Promise.reject(new Error('AudioContext no disponible'));
    const pendent = (async () => {
      const r = await fetch(url, { cache: 'force-cache' });
      if (!r.ok) throw new Error(`no s'ha pogut carregar ${fitxer} (${r.status})`);
      const bytes = await r.arrayBuffer();
      const buffer = await new Promise((resolve, reject) => {
        let resolt = false;
        const ok = (v) => { if (!resolt) { resolt = true; resolve(v); } };
        const mal = (e) => { if (!resolt) { resolt = true; reject(e); } };
        try {
          const resultat = a.decodeAudioData(bytes.slice(0), ok, mal);
          if (resultat && typeof resultat.then === 'function') resultat.then(ok, mal);
        } catch (e) { mal(e); }
      });
      this._buffers.set(url, buffer);
      return buffer;
    })();
    this._buffersPendents.set(url, pendent);
    pendent.finally(() => this._buffersPendents.delete(url)).catch(() => {});
    return pendent;
  },

  /** Programa la descàrrega una sola volta per canvi de pista. */
  _prepararFitxer(nom, token) {
    if (this._fitxerIntentatToken === token) return;
    this._fitxerIntentatToken = token;
    this._carregarBuffer(nom).then((buffer) => {
      if (token !== this._canvi || nom !== this.pista) return;
      this._reproduirFitxer(nom, buffer, token);
    }).catch((err) => {
      if (token !== this._canvi || nom !== this.pista) return;
      this.ctx?.log?.('contingut.so.musica', `fitxer ${nom}`, err?.message ?? err);
      const reserva = PISTES[nom]?.reserva;
      if (reserva && PISTES[reserva]?.mel?.length) {
        this._activarSeq(reserva);
        this._fondreFitxers();
      } else {
        this._seqPista = null;
        this._fundir(null);
        this._fondreFitxers();
      }
    });
  },

  /** Reprodueix un fitxer amb AudioBufferSourceNode → guany → bus `musica`. */
  _reproduirFitxer(nom, buffer, token) {
    const a = this.motor?.audio;
    if (!a || !this.motor?.busMusica || token !== this._canvi) return;
    const pista = PISTES[nom];
    this._seqPista = null;
    this._fundir(null);
    this._fondreFitxers();

    const font = a.createBufferSource();
    const guany = a.createGain();
    font.buffer = buffer;
    font.loop = pista.bucle === true;
    guany.gain.setValueAtTime(0.0001, a.currentTime);
    font.connect(guany);
    guany.connect(this.motor.busMusica);
    const inici = a.currentTime + 0.04;
    guany.gain.linearRampToValueAtTime(GUANY_PISTA, inici + FOS);
    const veu = { font, guany, nom, token, acabada: false };
    this._fitxersActius.add(veu);
    this.capaFitxer = veu;
    font.onended = () => {
      veu.acabada = true;
      this._fitxersActius.delete(veu);
      try { font.disconnect(); } catch { /* ja desconnectada */ }
      try { guany.disconnect(); } catch { /* ja desconnectat */ }
      if (this.capaFitxer === veu) this.capaFitxer = null;
    };
    try { font.start(inici); }
    catch (e) {
      this._fitxersActius.delete(veu);
      this.capaFitxer = null;
      this.ctx?.log?.('contingut.so.musica', `start ${nom}`, e?.message ?? e);
    }
  },

  /** Crea una capa de guany nova per a la seqüència i fon l'anterior. */
  _novaCapa() {
    const a = this.motor?.audio;
    if (!a || !this.motor?.busMusica) return;
    const anterior = this.capa;
    const capa = a.createGain();
    capa.gain.setValueAtTime(0.0001, a.currentTime);
    capa.connect(this.motor.busMusica);
    capa.gain.linearRampToValueAtTime(GUANY_PISTA, a.currentTime + FOS);
    this.capa = capa;
    if (anterior) this._fundir(anterior);
  },

  /** Fon una capa de seqüenciador i la desconnecta després. */
  _fundir(capa) {
    const a = this.motor?.audio;
    if (!a) return;
    const objectius = capa ? [capa] : (this.capa ? [this.capa] : []);
    if (!capa) this.capa = null;
    for (const node of objectius) {
      try {
        if (typeof node.gain.cancelAndHoldAtTime === 'function') node.gain.cancelAndHoldAtTime(a.currentTime);
        else {
          node.gain.cancelScheduledValues(a.currentTime);
          node.gain.setValueAtTime(Math.max(0.0001, node.gain.value), a.currentTime);
        }
        node.gain.linearRampToValueAtTime(0.0001, a.currentTime + FOS);
      } catch { /* el node ja està desconnectat */ }
      if (typeof setTimeout === 'function') {
        setTimeout(() => { try { node.disconnect(); } catch { /* res */ } }, (FOS + 2) * 1000);
      }
    }
  },

  /** Fon i atura les fonts de fitxer actives (un bucle o una pista d'una volta). */
  _fondreFitxers() {
    const a = this.motor?.audio;
    if (!a) return;
    for (const veu of [...this._fitxersActius]) {
      if (veu.fosa) continue;
      veu.fosa = true;
      try {
        if (typeof veu.guany.gain.cancelAndHoldAtTime === 'function') veu.guany.gain.cancelAndHoldAtTime(a.currentTime);
        else {
          veu.guany.gain.cancelScheduledValues(a.currentTime);
          veu.guany.gain.setValueAtTime(Math.max(0.0001, veu.guany.gain.value), a.currentTime);
        }
        veu.guany.gain.linearRampToValueAtTime(0.0001, a.currentTime + FOS);
        // `stop` amb hora futura respecta la fosa; `onended` allibera els nodes.
        veu.font.stop(a.currentTime + FOS + 0.03);
      } catch { /* la font ja havia acabat */ }
    }
    this.capaFitxer = null;
  },

  /** Programa un pas de la seqüència que encara està activa. */
  _programarPas(pas, temps) {
    const nom = this._seqPista;
    const p = PISTES[nom];
    const motor = this.motor;
    if (!p?.mel?.length || !motor?.audio || !this.capa) return;
    const desti = this.capa;
    const nota = p.mel[pas % p.mel.length];
    if (Number.isFinite(nota)) motor[p.ins]({
      freq: freq(nota), inici: temps, durada: this.pasDuracio * 0.9, volum: 0.14, desti,
    });
    const baix = p.baix[pas % p.baix.length];
    if (Number.isFinite(baix)) motor.baix({
      freq: freq(baix), inici: temps, durada: this.pasDuracio * 0.95, volum: 0.13, desti,
    });
    const colp = p.perc[pas % p.perc.length];
    if (colp) motor.tabalet({ inici: temps, volum: colp === 2 ? 0.18 : 0.09, desti });
    if (p.campanes?.includes(pas % p.mel.length)) {
      motor.campana({ inici: temps, freq: 233, durada: 2.6, volum: 0.09, desti });
    }
  },

  /** Programa les notes de la seqüència activa (cridat per Bucle). */
  frame() {
    const motor = this.motor;
    if (!motor?.audio) return;
    const desitjada = this.pista && PISTES[this.pista];
    if (desitjada?.fitxer) {
      this._prepararFitxer(this.pista, this._canvi);
    } else if (desitjada && (!this._seqPista || !this.capa)) {
      this._activarSeq(this.pista);
    }

    const p = PISTES[this._seqPista];
    if (!p?.mel?.length || !this.capa) return;
    const ara = motor.ara();
    if (this.seguent < ara) this.seguent = ara + 0.03;
    let programats = 0;
    while (this.seguent < ara + HORITZO && programats < PASSOS_PER_FRAME) {
      this._programarPas(this.pas, this.seguent);
      this.seguent += this.pasDuracio;
      this.pas = (this.pas + 1) % p.mel.length;
      programats++;
    }
  },
};

export { PISTES, FOS };
export default modul;
