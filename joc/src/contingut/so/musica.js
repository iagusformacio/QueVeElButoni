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

// Huit compassos de quatre temps. Cada casella és una corxera.
// El zero allarga la nota anterior i el punt deixa respirar la frase.
// Cada acord du el baix i les tres veus interiors, en notes MIDI.
const ACORDS = {
  rem: [38, 53, 57, 62], rem9: [38, 53, 60, 64], solm: [43, 55, 58, 62],
  sib: [34, 53, 58, 62], sib7M: [34, 53, 57, 62], fa: [41, 53, 57, 60],
  do: [36, 52, 55, 60], la: [33, 52, 57, 61], la7: [33, 55, 61, 64],
  mib: [39, 55, 58, 63], re: [38, 54, 57, 62], sol: [43, 55, 59, 62],
  sim: [35, 54, 59, 62], mim: [40, 55, 59, 64],
};

function partitura(tempo, ins, compassos) {
  const mel = [], baix = [], perc = [], acords = [];
  for (const [acord, frase, ritme, pols] of compassos) {
    const veus = ACORDS[acord];
    acords.push(veus);
    mel.push(...frase.split(' ').map(n => n === '.' ? null : Number(n)));
    perc.push(...Array.from(ritme, Number));
    // Tònica, quinta i octava. Un guió manté el baix.
    for (const signe of pols) {
      baix.push(signe === '.' ? null : signe === '-' ? 0
        : veus[0] + (signe === '5' ? 7 : signe === '8' ? 12 : 0));
    }
  }
  return { tempo, ins, mel, baix, perc, acords };
}

function llargaria(notes, i) {
  let n = 1;
  while (notes[i + n] === 0) n++;
  return n;
}

/** Seqüència completa de la cançó original (els 4 moviments seguits). */
const CANCO_SENCERA = Object.freeze([
  'butoni_01_intro_joc.mp3',
  'butoni_02_entre_nivells.mp3',
  'butoni_03_tornada_festa.mp3',
  'butoni_04_menu.mp3',
]);

const PISTES = Object.freeze({
  // «Al Micalet, de nit». Si el MP3 no es pot llegir, conserva la melodia antiga.
  menu: {
    fitxer: 'butoni_04_menu.mp3', bucle: true, reserva: 'menu',
    llista: ['butoni_04_menu.mp3', 'butoni_01_intro_joc.mp3', 'butoni_02_entre_nivells.mp3', 'butoni_03_tornada_festa.mp3'],
    tempo: 82, ins: 'dolcaina', campanes: [0, 8],
    mel: [74, null, 72, 70, 69, null, 67, null, 66, null, 67, 69, 70, null, 69, null],
    baix: [38, null, null, null, 36, null, null, null, 34, null, null, null, 38, null, null, null],
    perc: [2, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
  },
  // La introducció V-13: reprodueix tota la cançó seguida durant la seqüència.
  intro_joc: {
    fitxer: 'butoni_01_intro_joc.mp3', bucle: false, reserva: 'calma',
    llista: CANCO_SENCERA,
  },
  // Retorn al mapa entre nivells, una sola volta.
  mapa: { fitxer: 'butoni_02_entre_nivells.mp3', bucle: false, reserva: 'calma' },
  // Festa de victòria fora del Micalet, una sola volta.
  festa: { fitxer: 'butoni_03_tornada_festa.mp3', bucle: false, reserva: 'crema' },
  // «Llum de cresol» — pista instrumental alegre en bucle mentre construïxes.
  calma: {
    fitxer: 'butoni_calma_instrumental.mp3', bucle: true, volum: 0.72, reserva: 'calma',
    ...partitura(76, 'corda', [
      ['rem9', '69 0 . 65 64 0 62 .', '00000000', '1---..5.'],
      ['sib7M','65 0 0 . 69 0 70 .', '00000001', '1---....'],
      ['fa',   '72 0 69 . 67 65 0 .', '20000000', '1--.5-..'],
      ['do',   '64 0 0 . . . 60 64', '00000000', '1---....'],
      ['solm', '67 0 70 0 74 0 . 72', '20000000', '1--.5-..'],
      ['sib',  '70 0 . 69 65 0 62 .', '00000001', '1---..5.'],
      ['la7',  '64 0 67 . 65 64 61 0', '20000000', '1--.5-..'],
      ['rem',  '62 0 0 0 . . . .', '00000000', '1----...'],
    ]),
  },
  // «Qui toca a la porta?» — cançó sencera en bucle començant per tornada i ritme.
  combat: {
    fitxer: 'butoni_03_tornada_festa.mp3', bucle: true, volum: 0.92, reserva: 'combat',
    llista: ['butoni_03_tornada_festa.mp3', 'butoni_04_menu.mp3', 'butoni_01_intro_joc.mp3', 'butoni_02_entre_nivells.mp3'],
    ...partitura(124, 'acordio', [
      ['rem',  '62 . 65 69 . 67 65 .', '30102010', '1-.5-.8.'],
      ['do',   '64 67 . 72 0 . 67 64', '30012021', '1.5.8..5'],
      ['sib',  '65 . 62 65 . 70 69 65', '30102010', '1-.5-.8.'],
      ['la',   '64 0 . 61 64 . . .', '30022011', '1.5.8-..'],
      ['solm', '70 0 67 . 62 67 . 70', '30102010', '1-.5-.8.'],
      ['rem',  '69 65 . 62 . 65 69 72', '30012021', '1.5.8..5'],
      ['la7',  '73 0 69 . 67 64 61 .', '30203022', '1-.5-.8.'],
      ['rem',  '62 . 69 65 62 0 . .', '30002011', '1.5.1-..'],
    ]),
  },
  // «Sota l'arc» — cançó sencera per a l'Entrada Mora.
  entrada_mora: {
    fitxer: 'butoni_01_intro_joc.mp3', bucle: true, volum: 0.95, reserva: 'entrada_mora',
    llista: ['butoni_01_intro_joc.mp3', 'butoni_03_tornada_festa.mp3', 'butoni_04_menu.mp3', 'butoni_02_entre_nivells.mp3'],
    ...partitura(92, 'metall', [
      ['re',   '62 0 0 63 66 0 67 .', '40013020', '1--.5-..'],
      ['mib',  '70 0 67 0 63 0 . .', '40023011', '1--.5-.5'],
      ['solm', '62 0 67 69 70 0 69 67', '40013020', '1--.5-..'],
      ['re',   '66 0 0 0 . . 62 66', '40023022', '1--.8-..'],
      ['sib',  '70 0 0 72 74 0 72 .', '40013020', '1--.5-..'],
      ['mib',  '75 0 74 72 70 0 . 67', '40023011', '1--.5-.5'],
      ['solm', '69 70 67 0 . 66 67 63', '40213022', '1--.5-..'],
      ['re',   '62 0 0 0 0 . . .', '40002011', '1----...'],
    ]),
  },
  // «Espurnes al Micalet» — cançó sencera per al clímax de la Cremà.
  crema: {
    fitxer: 'butoni_03_tornada_festa.mp3', bucle: true, volum: 1.0, reserva: 'crema',
    llista: ['butoni_03_tornada_festa.mp3', 'butoni_04_menu.mp3', 'butoni_01_intro_joc.mp3', 'butoni_02_entre_nivells.mp3'],
    ...partitura(132, 'dolcaina', [
      ['re',   '62 66 69 74 0 . 73 69', '40130120', '1-.5-.8.'],
      ['sol',  '71 0 67 74 . 71 69 67', '40030121', '1-.5-.8.'],
      ['sim',  '66 . 71 73 74 0 71 .', '40130120', '1-.5-.8.'],
      ['la',   '69 0 0 . 64 66 67 69', '40023022', '1--.5-..'],
      ['re',   '74 0 73 74 0 69 66 .', '40130120', '1-.5-.8.'],
      ['mim',  '67 71 74 76 0 74 71 .', '40030121', '1-.5-.8.'],
      ['la7',  '73 0 69 67 64 . 69 73', '40213022', '1-.5-.8.'],
      ['re',   '74 0 69 66 62 0 . .', '40003011', '1-.5-.1.'],
    ]),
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
    this._onFiTema = null;
    Object.assign(this.servei, {
      musica: (pista) => this.posar(pista),
      alternarMusica: () => this.alternar(),
      musicaSilenciada: () => this.silenciat,
      reproduirTemaSencer: (onFi) => this.reproduirTemaSencer(onFi),
      aturarTema: () => this.aturarTema(),
      temaActiu: () => this.temaActiu(),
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

  /** Indica si el tema vocal complet del Butoni està sonant ara mateix. */
  temaActiu() {
    return this.pista === 'intro_joc' && !this.silenciat
      && (!!this.capaFitxer || this._fitxerIntentatToken === this._canvi);
  },

  /** Reproduïx la cançó completa (4 parts) des del menú principal. */
  reproduirTemaSencer(onFi = null) {
    this._esperantGest = false;
    this._pistaPendent = null;
    try { this.servei?.desbloquejar?.(); } catch { /* sense àudio */ }
    try { this.motor?.audio?.resume?.(); } catch { /* sense àudio */ }
    if (this.silenciat) this.alternar();
    this._onFiTema = typeof onFi === 'function' ? onFi : null;
    this.pista = null;
    this.posar('intro_joc');
    return true;
  },

  /** Atura el tema complet del Butoni i neteja la crida de retorn. */
  aturarTema() {
    this._onFiTema = null;
    this.posar(null);
  },

  /** Canvia de pista; null/undefined o un nom desconegut fon cap a silenci. */
  posar(nom) {
    const pista = (typeof nom === 'string' && Object.hasOwn(PISTES, nom)) ? nom : null;
    if (pista !== 'intro_joc' && this._onFiTema) {
      const cb = this._onFiTema;
      this._onFiTema = null;
      try { cb(); } catch { /* sense listener */ }
    }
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
    this._volta = 0;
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

  /** Carrega i descodifica un fitxer MP3 una sola volta per URL. */
  _carregarBufferFitxer(fitxer) {
    if (!fitxer) return Promise.reject(new Error('fitxer de música absent'));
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

  /** Carrega i descodifica un MP3 una sola volta per URL. */
  _carregarBuffer(nom) {
    const fitxer = PISTES[nom]?.fitxer;
    if (!fitxer) return Promise.reject(new Error(`la pista ${nom} no és un fitxer`));
    return this._carregarBufferFitxer(fitxer);
  },

  /** Programa la descàrrega una sola volta per canvi de pista. */
  _prepararFitxer(nom, token) {
    if (this._fitxerIntentatToken === token) return;
    this._fitxerIntentatToken = token;
    const activarReserva = () => {
      const reserva = PISTES[nom]?.reserva;
      if (reserva && PISTES[reserva]?.mel?.length) {
        this._activarSeq(reserva);
        this._fondreFitxers();
      } else {
        this._seqPista = null;
        this._fundir(null);
        this._fondreFitxers();
      }
    };
    if (!this.motor?.audio?.decodeAudioData) {
      activarReserva();
      return;
    }
    const pista = PISTES[nom];
    const primerFitxer = pista?.llista?.[0] ?? pista?.fitxer;
    this._carregarBufferFitxer(primerFitxer).then((buffer) => {
      if (token !== this._canvi || nom !== this.pista) return;
      this._reproduirFitxer(nom, buffer, token, 0, FOS);
    }).catch((err) => {
      if (token !== this._canvi || nom !== this.pista) return;
      this.ctx?.log?.('contingut.so.musica', `fitxer ${nom}`, err?.message ?? err);
      activarReserva();
    });
  },

  /** Reprodueix un fitxer amb AudioBufferSourceNode → guany → bus `musica`. */
  _reproduirFitxer(nom, buffer, token, indexLlista = 0, fosEntrada = FOS) {
    const a = this.motor?.audio;
    if (!a || !this.motor?.busMusica || token !== this._canvi) return;
    const pista = PISTES[nom];
    const llista = Array.isArray(pista.llista) && pista.llista.length ? pista.llista : [pista.fitxer];
    const teLlista = llista.length > 1;
    const seguentIdx = teLlista
      ? (indexLlista + 1 < llista.length ? indexLlista + 1 : (pista.bucle === true ? 0 : -1))
      : -1;

    this._seqPista = null;
    this._fundir(null);
    this._fondreFitxers();

    const font = a.createBufferSource();
    const guany = a.createGain();
    font.buffer = buffer;
    font.loop = !teLlista && pista.bucle === true;
    guany.gain.setValueAtTime(0.0001, a.currentTime);
    font.connect(guany);
    guany.connect(this.motor.busMusica);
    const inici = a.currentTime + 0.04;
    const guanyDesti = GUANY_PISTA * (Number.isFinite(pista.volum) ? pista.volum : 1);
    guany.gain.linearRampToValueAtTime(guanyDesti, inici + Math.max(0.05, fosEntrada));
    const veu = { font, guany, nom, token, acabada: false };
    this._fitxersActius.add(veu);
    this.capaFitxer = veu;

    if (seguentIdx >= 0 && llista[seguentIdx]) {
      void this._carregarBufferFitxer(llista[seguentIdx]).catch(() => {});
    }

    font.onended = () => {
      veu.acabada = true;
      this._fitxersActius.delete(veu);
      try { font.disconnect(); } catch { /* ja desconnectada */ }
      try { guany.disconnect(); } catch { /* ja desconnectat */ }
      if (this.capaFitxer === veu) this.capaFitxer = null;
      if (!veu.fosa && seguentIdx >= 0 && token === this._canvi && nom === this.pista) {
        const segFitxer = llista[seguentIdx];
        this._carregarBufferFitxer(segFitxer).then((segBuf) => {
          if (!veu.fosa && token === this._canvi && nom === this.pista) {
            this._reproduirFitxer(nom, segBuf, token, seguentIdx, 0.12);
          }
        }).catch(() => {});
      } else if (!veu.fosa && seguentIdx < 0 && nom === 'intro_joc' && token === this._canvi && this._onFiTema) {
        const cb = this._onFiTema;
        this._onFiTema = null;
        try { cb(); } catch { /* sense listener */ }
      }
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
        // Si el crescendo ja ha acabat, la rampa partiria de l'últim esdeveniment
        // antic. Fixem el valor actual perquè el fos ocupe els 0,8 s sencers.
        const ara = a.currentTime;
        const nivell = Math.max(.0001, node.gain.value);
        if (typeof node.gain.cancelAndHoldAtTime === 'function') node.gain.cancelAndHoldAtTime(ara);
        else node.gain.cancelScheduledValues(ara);
        node.gain.setValueAtTime(nivell, ara);
        node.gain.linearRampToValueAtTime(.0001, ara + FOS);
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

  /** Alternem instrumentació, arpegis i silencis en un cicle de quatre voltes. */
  _interpretar(p, i, temps) {
    const motor = this.motor;
    const desti = this.capa;
    const pas = this.pasDuracio;
    const lloc = i % 8;
    const compas = Math.floor(i / 8);
    const volta = this._volta;
    const calma = p === PISTES.calma;
    const resposta = compas >= 4;
    const acord = p.acords[compas];
    const inici = temps + (p === PISTES.combat && i % 2 ? .043 * pas : 0);
    const tocar = (veu, nota, durada, volum, pan = 0, retard = 0) =>
      motor.veuMusical(veu, { freq: freq(nota), durada, volum, pan, inici: inici + retard, desti });

    const nota = p.mel[i];
    if (nota && !(volta === 2 && compas < 2)) {
      let veu = p.ins;
      if (calma && resposta && volta % 2) veu = 'acordio';
      if (p === PISTES.combat && resposta && volta % 2) veu = 'dolcaina';
      if (p === PISTES.crema && !resposta && volta % 2) veu = 'metall';
      const intensitat = (lloc === 0 ? 1 : lloc % 2 ? .79 : .90) * (resposta ? 1 : .93);
      const llarg = llargaria(p.mel, i);
      const articulacio = veu === 'corda' ? 1.24 : veu === 'metall' ? .92 : .78;
      tocar(veu, nota, (llarg - 1 + articulacio) * pas,
        intensitat * (veu === 'corda' ? .165 : .112), .075);
    }
    if (p.baix[i]) {
      tocar('baix', p.baix[i], (llargaria(p.baix, i) - .16) * pas, lloc ? .079 : .109);
    }
    if (!lloc) {
      // Entrades escalonades i conducció pròxima de les tres veus interiors.
      for (let j = 1; j <= 3; j++) {
        tocar('coixi', acord[j], pas * 7.7, calma ? .039 : .032, (j - 2) * .32, j * .014);
      }
    }
    const arpegi = calma ? [1, 2, 3, 2] : [2, 1, 3, 2];
    if (lloc % 2 && (!nota || volta !== 0 || !calma)) {
      const index = arpegi[(Math.floor(lloc / 2) + volta) % 4];
      tocar('corda', acord[index] + (volta === 2 && !nota ? 12 : 0),
        pas * 1.18, nota ? .043 : .069, -.28, .012);
    }
    const accent = p.perc[i];
    if (accent && (volta !== 2 || accent >= 2)) motor.tabaletMusical({ inici, accent, desti });
    if (i === p.mel.length - 1) this._volta = (volta + 1) % 4;
  },

  /** Programa un pas de la seqüència que encara està activa. */
  _programarPas(pas, temps) {
    const nom = this._seqPista;
    const p = PISTES[nom];
    const motor = this.motor;
    if (!p?.mel?.length || !motor?.audio || !this.capa) return;
    const desti = this.capa;
    if (p.acords) return this._interpretar(p, pas, temps);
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
