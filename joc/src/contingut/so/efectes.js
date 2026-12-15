/**
 * Efectes de so (FETS · L5 · ampliat S-05).
 * -----------------------------------------
 * Escolta EV.SO {nom, x, z, volum} i cobrix els noms de la llista `SO`
 * del contracte amb receptes sintetitzades o el stinger MP3 de desbloqueig. Aplica volum per distància i
 * panoràmica segons `motor.camera` (suportant tant `THREE.PerspectiveCamera`
 * amb `camera.position.{x,z}` com dobles de prova amb `camera.{x,z}`),
 * desbloqueja l'`AudioContext` en el primer gest real de partida (fins i tot
 * si la partida s'ha obert amb `?autostart=1`), evita duplicats en el mateix
 * fotograma i limita les veus simultànies per a no saturar.
 *
 * No registra cap servei nou: MUTA el servei 'so' de sintetitzador.js.
 * Si no hi ha AudioContext o el navegador no té WebAudio, `reproduir` no fa
 * res: el joc continua en silenci sense errors.
 */
import { EV, VERSIO_CONTRACTE } from '../../nucli/contracte.js';
import { freq } from './sintetitzador.js';

const FITXERS_EFECTE = Object.freeze({ desbloqueig: 'butoni_05_stinger_curt.mp3' });

/** URL relativa al paquet del joc, també des d'una subcarpeta web. */
export function urlAudioEfecte(nomFitxer) {
  return new URL(`../../../recursos/so/musica/${nomFitxer}`, import.meta.url).href;
}

/**
 * Recepta per nom de so.
 *   i  instrument del motor · f freqüència inicial · ff freqüència final
 *   d  durada en segons · v volum base (abans de distància i opcions.volum)
 *   notes  seqüència MIDI per a motius curts amb la dolçaina
 * Cap d'aquestes xifres és d'equilibri: són paràmetres de presentació sonora.
 */
const RECEPTES = Object.freeze({
  cavar: { i: 'soroll', f: 380, ff: 160, d: 0.13, v: 0.42 },
  colonitzar: { i: 'to', forma: 'triangle', f: 196, ff: 294, d: 0.30, v: 0.22 },
  fortificar: { i: 'soroll', f: 220, ff: 90, d: 0.22, v: 0.35 },
  caramels: { i: 'to', forma: 'sine', f: 880, ff: 1320, d: 0.12, v: 0.18 },
  agafar: { i: 'to', forma: 'sine', f: 520, ff: 760, d: 0.10, v: 0.16 },
  deixar: { i: 'to', forma: 'sine', f: 640, ff: 380, d: 0.12, v: 0.16 },
  bufetada: { i: 'soroll', f: 1200, ff: 300, d: 0.09, v: 0.45 },
  construir: { i: 'soroll', f: 500, ff: 180, d: 0.28, v: 0.38 },
  vendre: { i: 'to', forma: 'square', f: 660, ff: 330, d: 0.16, v: 0.13 },
  alerta: { i: 'to', forma: 'square', f: 740, d: 0.18, v: 0.14 },
  campana: { i: 'campana', v: 0.24 },
  cop: { i: 'tabalet', v: 0.26 },
  cop_fort: { i: 'tabalet', v: 0.48 },
  estabornit_monstre: { i: 'to', forma: 'sawtooth', f: 300, ff: 80, d: 0.35, v: 0.20 },
  heroi_fuig: { i: 'dolcaina', notes: [72, 69, 65], d: 0.12, v: 0.14 },
  plor: { i: 'dolcaina', notes: [67, 65, 64], d: 0.22, v: 0.13 },
  riure_xiquet: { i: 'dolcaina', notes: [76, 79, 76, 72], d: 0.09, v: 0.13 },
  truc_o_tracte: { i: 'dolcaina', notes: [64, 67, 71, 67], d: 0.13, v: 0.15 },
  masclet: { i: 'explosio', d: 0.70, v: 0.50 },
  traca: { i: 'soroll', f: 1800, ff: 400, d: 0.50, v: 0.30 },
  foc: { i: 'soroll', f: 900, ff: 300, d: 0.60, v: 0.28 },
  cura: { i: 'to', forma: 'sine', f: 523, ff: 784, d: 0.35, v: 0.20 },
  esglai: { i: 'to', forma: 'sawtooth', f: 180, ff: 900, d: 0.28, v: 0.22 },
  portal: { i: 'to', forma: 'sine', f: 110, ff: 880, d: 0.70, v: 0.22 },
  encanteri: { i: 'metall', f: 440, d: 0.50, v: 0.18 },
  recerca: { i: 'dolcaina', notes: [67, 71, 74], d: 0.14, v: 0.15 },
  nivell: { i: 'dolcaina', notes: [72, 76, 79], d: 0.14, v: 0.17 },
  victoria: { i: 'campana', f: 294, v: 0.26 },
  derrota: { i: 'baix', f: 110, ff: 55, d: 1.20, v: 0.30 },
  desbloqueig: { i: 'dolcaina', notes: [72, 79, 84], d: 0.13, v: 0.28 },
  tirori: { i: 'dolcaina', notes: [67, 72, 76, 79, 76, 72], d: 0.11, v: 0.23 },
  clic: { i: 'to', forma: 'square', f: 900, d: 0.04, v: 0.08 },
  error: { i: 'to', forma: 'square', f: 180, ff: 120, d: 0.18, v: 0.16 },
  pas: { i: 'soroll', f: 260, ff: 120, d: 0.07, v: 0.13 },
  cacareig: { i: 'dolcaina', notes: [79, 76, 74, 76], d: 0.08, v: 0.12 },
  xiulet: { i: 'to', forma: 'sine', f: 1200, ff: 1800, d: 0.35, v: 0.14 },
  ventallada: { i: 'soroll', f: 1400, ff: 250, d: 0.20, v: 0.32 },
  mascleta: { i: 'explosio', d: 1.00, v: 0.55 },
  menjar: { i: 'soroll', f: 700, ff: 350, d: 0.15, v: 0.18 },
  roncar: { i: 'soroll', f: 120, ff: 70, d: 0.90, v: 0.20 },
  bunyol: { i: 'to', forma: 'sine', f: 660, ff: 990, d: 0.18, v: 0.16 },
  trinquet_pilota: { i: 'tabalet', v: 0.20 },
  // Claus d'ambientació de les intros per poble (dades/intro_nivells.json).
  intro_morella: { i: 'campana', f: 392, ff: 370, d: 0.55, v: 0.22 },
  butoni_arriba: { i: 'baix', f: 165, ff: 220, d: 0.35, v: 0.22 },
  onada_lluny: { i: 'soroll', f: 360, ff: 180, d: 0.55, v: 0.18 },
  perola_coure: { i: 'metall', f: 280, ff: 240, d: 0.45, v: 0.20 },
  mar_onades: { i: 'soroll', f: 420, ff: 160, d: 0.85, v: 0.16 },
  pedra_grinyola: { i: 'soroll', f: 680, ff: 340, d: 0.40, v: 0.18 },
  tretze_sustos: { i: 'campana', f: 523, ff: 493, d: 0.65, v: 0.20 },
  gaiates_desfilada: { i: 'tabalet', v: 0.22 },
  gegant_pas: { i: 'baix', f: 95, ff: 65, d: 0.45, v: 0.28 },
  petard: { i: 'explosio', d: 0.55, v: 0.38 },
  placa_nit: { i: 'campana', f: 440, ff: 415, d: 0.50, v: 0.18 },
  entrada_mussa: { i: 'dolcaina', notes: [62, 64, 65, 69], d: 0.13, v: 0.18 },
});

/** Límits de presentació; es poden ajustar des d'equilibri.jugabilitat.so. */
const MAX_VEUS = 14;
const ABAST_PAN = 18;
const ATENUACIO_MINIMA = 0.25;
/** Finestra mínima (s, < 1 tick de 50 ms) per a no duplicar idèntic nom el mateix tick. */
const FINESTRA_DEDUP_S = 0.012;

/** Panoràmica i atenuació segons la distància a la càmera de MOTOR. */
function espacialitzar(ctx, opcions) {
  const motor = ctx?.serveis?.obtenir?.('motor');
  const c = motor?.camera ?? motor?.objectiu ?? null;
  const pos = c?.position ?? c;
  const cx = Number(pos?.x);
  const cz = Number(pos?.z);
  const x = Number(opcions?.x);
  const z = Number(opcions?.z);
  if (![cx, cz, x, z].every(Number.isFinite)) return { pan: 0, atenuacio: 1 };
  const dx = x - cx;
  const dz = z - cz;
  const distancia = Math.sqrt(dx * dx + dz * dz);
  const abast = ctx?.dades?.equilibri?.jugabilitat?.so?.abastPan ?? ABAST_PAN;
  const pan = Math.max(-1, Math.min(1, dx / Math.max(1, abast)));
  const atenuacio = Math.max(ATENUACIO_MINIMA, 1 - distancia / Math.max(1, abast * 2));
  return { pan, atenuacio };
}

const modul = {
  id: 'contingut.so.efectes',
  contracte: VERSIO_CONTRACTE,

  /** @param {object} ctx */
  init(ctx) {
    this.ctx = ctx;
    this.servei = ctx.serveis.obtenir('so');
    if (!this.servei) return;
    this.motor = this.servei.motor;
    this.actives = [];
    this.ultimPerNom = new Map();
    this.comptador = 0;
    this.perNom = Object.create(null);
    this.maxVeus = ctx.dades?.equilibri?.jugabilitat?.so?.maxVeus ?? MAX_VEUS;
    this._buffers = new Map();
    this._buffersPendents = new Map();

    const despertar = () => {
      if (!this.motor?.audio || this.motor.audio.state === 'suspended') {
        this.servei?.desbloquejar?.();
      }
    };

    Object.assign(this.servei, {
      reproduir: (nom, opcions) => this.reproduir(nom, opcions),
      estadistiques: () => ({
        total: this.comptador,
        perNom: Object.assign({}, this.perNom),
        estatAudio: this.motor?.audio?.state ?? 'inactiu',
      }),
    });

    for (const ev of [EV.CLIC_CASELLA, EV.CLIC_ENTITAT, EV.ARROSSEGAR, EV.TECLA, EV.MODE_CANVI]) {
      ctx.bus.on(ev, despertar);
    }
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      const gest = () => {
        despertar();
        if (this.motor?.audio?.state === 'running') {
          window.removeEventListener('pointerdown', gest, true);
          window.removeEventListener('keydown', gest, true);
        }
      };
      window.addEventListener('pointerdown', gest, { capture: true, passive: true });
      window.addEventListener('keydown', gest, { capture: true, passive: true });
    }

    ctx.bus.on(EV.SO, (dades) => this.reproduir(dades?.nom, dades));
  },

  /** Carrega i descodifica el stinger de desbloqueig una sola volta. */
  _carregarBufferFitxer(nom) {
    const fitxer = FITXERS_EFECTE[nom];
    if (!fitxer) return Promise.reject(new Error(`efecte sense fitxer: ${nom}`));
    const url = urlAudioEfecte(fitxer);
    if (this._buffers.has(url)) return Promise.resolve(this._buffers.get(url));
    if (this._buffersPendents.has(url)) return this._buffersPendents.get(url);
    const audio = this.motor?.audio;
    if (!audio?.decodeAudioData) return Promise.reject(new Error('AudioContext no disponible'));
    const pendent = (async () => {
      const resposta = await fetch(url, { cache: 'force-cache' });
      if (!resposta.ok) throw new Error(`no s'ha pogut carregar ${fitxer} (${resposta.status})`);
      const bytes = await resposta.arrayBuffer();
      const buffer = await new Promise((resolve, reject) => {
        let acabat = false;
        const ok = (valor) => { if (!acabat) { acabat = true; resolve(valor); } };
        const mal = (error) => { if (!acabat) { acabat = true; reject(error); } };
        try {
          const resultat = audio.decodeAudioData(bytes.slice(0), ok, mal);
          if (resultat && typeof resultat.then === 'function') resultat.then(ok, mal);
        } catch (error) { mal(error); }
      });
      this._buffers.set(url, buffer);
      return buffer;
    })();
    this._buffersPendents.set(url, pendent);
    pendent.finally(() => this._buffersPendents.delete(url)).catch(() => {});
    return pendent;
  },

  /** Stinger MP3 → guany → panoràmica opcional → bus d'efectes. */
  _reproduirFitxer(nom, buffer, args) {
    const audio = this.motor?.audio;
    const desti = this.motor?.busEfectes;
    if (!audio || !desti) return false;
    const font = audio.createBufferSource();
    const guany = audio.createGain();
    const pan = audio.createStereoPanner && Number.isFinite(args.pan) && args.pan !== 0
      ? audio.createStereoPanner() : null;
    font.buffer = buffer;
    font.loop = false;
    guany.gain.setValueAtTime(0.0001, audio.currentTime);
    guany.gain.linearRampToValueAtTime(Math.max(0.0001, args.volum), audio.currentTime + 0.025);
    font.connect(guany);
    if (pan) {
      pan.pan.setValueAtTime(Math.max(-1, Math.min(1, args.pan)), audio.currentTime);
      guany.connect(pan);
      pan.connect(desti);
    } else guany.connect(desti);
    font.onended = () => {
      try { font.disconnect(); } catch { /* ja desconnectada */ }
      try { guany.disconnect(); } catch { /* ja desconnectat */ }
      try { pan?.disconnect(); } catch { /* node opcional */ }
    };
    try { font.start(Math.max(audio.currentTime + 0.02, args.inici)); return true; }
    catch (error) {
      this.ctx?.log?.('contingut.so.efectes', `start ${nom}`, error?.message ?? error);
      try { font.disconnect(); } catch { /* res */ }
      try { guany.disconnect(); } catch { /* res */ }
      try { pan?.disconnect(); } catch { /* res */ }
      return false;
    }
  },

  /** Reserva sintetitzada si el MP3 falta, no es descodifica o no pot sonar. */
  _reservaFitxer(nom, args, recepta) {
    if (nom !== 'desbloqueig' || !Array.isArray(recepta.notes)) return;
    const motor = this.motor;
    const pas = recepta.d ?? 0.13;
    const inici = Math.max(args.inici, motor.ara() + 0.01);
    recepta.notes.forEach((nota, i) => motor.dolcaina(Object.assign({}, args, {
      freq: freq(nota), inici: inici + i * pas, durada: pas * 0.9, volum: args.volum * 0.65,
    })));
  },

  /** Reprodueix un so del contracte. Torna false si no s'ha pogut. */
  reproduir(nom, opcions = {}) {
    const motor = this.motor;
    if (!motor?.audio) return false;
    if (motor.audio.state === 'suspended') {
      try { motor.audio.resume?.()?.catch?.(() => {}); } catch { /* silenciós */ }
    }
    const clau = (typeof nom === 'string' && RECEPTES[nom]) ? nom : 'clic';
    const recepta = RECEPTES[clau];
    const ara = motor.ara();
    const rellotgeJoc = Number(this.ctx?.estat?.temps?.segons);
    const araRel = ara > 0 ? ara
      : (Number.isFinite(rellotgeJoc) && rellotgeJoc > 0 ? rellotgeJoc
        : ((typeof performance !== 'undefined' && typeof performance.now === 'function')
          ? performance.now() * 0.001 : 0));
    const ultim = this.ultimPerNom?.get(clau) ?? -Infinity;
    if (araRel - ultim < FINESTRA_DEDUP_S) return false;

    this.actives = this.actives.filter((fi) => fi > ara);
    if (this.actives.length >= this.maxVeus) return false;
    const { pan, atenuacio } = espacialitzar(this.ctx, opcions);
    const volum = (recepta.v ?? 0.2) * atenuacio * (opcions.volum ?? 1);
    if (volum <= 0) return false;
    const inici = ara + 0.005;
    const comu = { inici, pan, volum, desti: motor.busEfectes };
    let fi = inici + (recepta.d ?? 0.2);

    if (FITXERS_EFECTE[clau]) {
      // La descàrrega no bloqueja el joc; si falla, sona la reserva de dolçaina.
      this._carregarBufferFitxer(clau).then((buffer) => {
        if (!this._reproduirFitxer(clau, buffer, comu)) this._reservaFitxer(clau, comu, recepta);
      }).catch((error) => {
        this.ctx?.log?.('contingut.so.efectes', `fitxer ${clau}`, error?.message ?? error);
        this._reservaFitxer(clau, comu, recepta);
      });
      fi = inici + 2.5; // aproximació per al límit de veus; el fitxer és un stinger curt.
    } else if (Array.isArray(recepta.notes)) {
      const pas = recepta.d ?? 0.14;
      for (let k = 0; k < recepta.notes.length; k++) {
        motor.dolcaina(Object.assign({}, comu, {
          freq: freq(recepta.notes[k]), durada: pas * 0.9, inici: inici + k * pas,
        }));
      }
      fi = inici + recepta.notes.length * pas;
    } else {
      const args = Object.assign({}, comu, {
        freq: recepta.f ?? 440, freqFinal: recepta.ff,
        durada: recepta.d ?? 0.2, forma: recepta.forma,
      });
      const instrument = recepta.i;
      if (instrument === 'campana') motor.campana(args);
      else if (instrument === 'tabalet') motor.tabalet(Object.assign({}, comu, { durada: 0.13 }));
      else if (instrument === 'explosio') motor.explosio(args);
      else if (instrument === 'baix') motor.baix(args);
      else if (instrument === 'metall') motor.metall(args);
      else if (instrument === 'dolcaina') motor.dolcaina(args);
      else if (instrument === 'soroll') motor.soroll(Object.assign({ filtre: 'bandpass' }, args));
      else motor.to(Object.assign({ forma: recepta.forma ?? 'sine' }, args));
    }
    this.ultimPerNom?.set(clau, araRel);
    this.comptador = (this.comptador ?? 0) + 1;
    if (this.perNom) this.perNom[clau] = (this.perNom[clau] ?? 0) + 1;
    this.actives.push(fi);
    return true;
  },
};

export { RECEPTES, FITXERS_EFECTE, espacialitzar };
export default modul;
