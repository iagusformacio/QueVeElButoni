/**
 * Entrada → ordres. Propietari: ELENA (L1 · actualitzat E10 L4).
 *
 * Interpreta CLIC_CASELLA, CLIC_ENTITAT, ARROSSEGAR i MODE_CANVI segons el mode
 * del jugador. Ací no es decidix res de dibuix ni es toca DOM o Three.js:
 * només es marquen parets, es construïxen sales, s'agafen/deixen monstres amb
 * la Mà de la Iaia, es donen espardenyades i es deleguen les accions de L4:
 *   - MODE.TRAMPA    → `joc.trampes.construir(tipus, x, z)`
 *   - MODE.PORTA     → `joc.portes.construir(tipus, x, z)`
 *   - MODE.ENCANTERI → `joc.encanteris.llancar(tipus, x, z)`
 * Si el servei corresponent no està registrat, l'ordre és un no-op segur.
 */
import {
  EV, MODE, TERRENY, BANDOL, MONSTRE, ITEM, DECORAT, CATEGORIA,
  ANIM, ICONA, VERSIO_CONTRACTE,
} from '../nucli/contracte.js';
import { casellaDe } from './cami.js';
import { emetreAlerta } from './economia.js';

/** Configuració d'ordres amb valors de seguretat. */
function configuracio(ctx) {
  const c = ctx.dades.equilibri?.jugabilitat?.construccio ?? {};
  return { maximCasellesPerArrossegar: c.maximCasellesPerArrossegar ?? 64 };
}

export class Ordres {
  /** @param {object} ctx */
  constructor(ctx) {
    this.ctx = ctx;
    this.cfg = configuracio(ctx);
  }

  /** Canvia el mode i avisa la interfície (la mateixa clau que usa el CONTINGUT). */
  posarMode(mode, tipus = null) {
    this.ctx.estat.jugador.mode = mode;
    this.ctx.estat.jugador.modeTipus = tipus;
    this.ctx.bus.emit(EV.MODE_CANVI, { mode, tipus });
  }

  /** Cancel·la qualsevol mode d'eina i torna a la Mà. */
  cancelarMode() {
    if (this.ctx.estat.jugador.mode === MODE.MA) return;
    this.posarMode(MODE.MA, null);
    this.ctx.bus.emit(EV.SO, { nom: 'clic' });
  }

  /** Es pot marcar esta casella per a cavar? */
  potMarcar(x, z) {
    const { mapa } = this.ctx;
    if (!mapa.dins(x, z) || !mapa.revelat(x, z)) return false;
    if (mapa.esCavable(x, z)) return true;
    // Un mur fortificat propi es pot tornar a marcar per a obrir pas.
    return mapa.terreny(x, z) === TERRENY.MUR_FORT
      && mapa.propietari(x, z) === BANDOL.MONSTRES;
  }

  /** Marca o desmarca una paret. */
  marcar(x, z, valor) {
    const { mapa, dades } = this.ctx;
    if (!this.potMarcar(x, z) || mapa.marcat(x, z) === valor) return false;
    mapa.posarMarca(x, z, valor);
    if (valor && mapa.terreny(x, z) === TERRENY.MUR_FORT) {
      mapa.posarSalut(x, z, dades.equilibri.terreny.mur_fort.trencar);
    }
    return true;
  }

  /** Marca/desmarca tot un rectangle amb un sol MAPA_CANVI_LOT. */
  marcarRectangle(x0, z0, x1, z1) {
    const { mapa, bus } = this.ctx;
    const valor = !mapa.marcat(x0, z0);
    const xa = Math.min(x0, x1), xb = Math.max(x0, x1);
    const za = Math.min(z0, z1), zb = Math.max(z0, z1);
    let canvis = 0;
    mapa.lot(() => {
      for (let z = za; z <= zb; z++) {
        for (let x = xa; x <= xb; x++) if (this.marcar(x, z, valor)) canvis++;
      }
    });
    if (canvis) bus.emit(EV.SO, { nom: 'clic' });
    return canvis;
  }

  /** Construïx un rectangle de sales, cobrant per casella i saltant les invàlides. */
  construirRectangle(tipus, x0, z0, x1, z1) {
    const construccio = this.ctx.serveis.obtenir('joc.construccio');
    if (!construccio) return 0;
    const xa = Math.min(x0, x1), xb = Math.max(x0, x1);
    const za = Math.min(z0, z1), zb = Math.max(z0, z1);
    let fetes = 0;
    for (let z = za; z <= zb && fetes < this.cfg.maximCasellesPerArrossegar; z++) {
      for (let x = xa; x <= xb && fetes < this.cfg.maximCasellesPerArrossegar; x++) {
        if (construccio.construir(tipus, x, z)) fetes++;
      }
    }
    return fetes;
  }

  /** Agafa una pila de caramels directament (extra de la Mà). */
  prendrePila(pila) {
    const { ctx } = this;
    const q = pila.dades?.quantitat ?? 0;
    if (q <= 0) return false;
    const delta = ctx.canviarRecursos({ caramels: q }, 'recollir').caramels;
    ctx.estat.estadistiques.caramelsRecuperats += delta;
    ctx.bus.emit(EV.FX, { tipus: 'caramels', x: pila.x, y: 0.4, z: pila.z });
    ctx.bus.emit(EV.SO, { nom: 'agafar', x: pila.x, z: pila.z });
    if (delta >= q) {
      ctx.entitats.eliminar(pila.id);
    } else {
      pila.dades.quantitat = q - delta;
      emetreAlerta(ctx, 'sac_ple', Math.floor(pila.x), Math.floor(pila.z));
    }
    return true;
  }

  /** Pila de caramels que hi ha en una casella. */
  pilaA(x, z) {
    return this.ctx.entitats.filtre((e) => e.tipus === ITEM.CARAMELS
      && Math.floor(e.x) === x && Math.floor(e.z) === z
      && (e.dades?.quantitat ?? 0) > 0)[0] ?? null;
  }

  /** Espardenyada a un monstre que no és un Butoni (L2 pren el relleu). */
  _espardenyadaGenerica(ent) {
    const { ctx } = this;
    const eq = ctx.dades.equilibri;
    const ma = ctx.serveis.obtenir('joc.ma');
    if (ma?.espardenyada) { ma.espardenyada(ent); return; }
    const necessitats = ctx.serveis.obtenir('joc.necessitats');
    ctx.estat.estadistiques.espardenyades++;
    ctx.bus.emit(EV.MA_BUFETADA, { id: ent.id });
    ctx.bus.emit(EV.SO, { nom: 'bufetada', x: ent.x, z: ent.z });
    ctx.bus.emit(EV.FX, { tipus: 'estrelles', x: ent.x, y: 0.6, z: ent.z });
    if (necessitats?.espardenyada) { necessitats.espardenyada(ent); return; }
    ent.vida = Math.max(1, ent.vida - ent.vidaMax * (eq.espardenyada?.danyPercentatge ?? 0.05));
    ent.dades.humor = Math.max(0, Math.min(100,
      (ent.dades.humor ?? eq.necessitats?.humorInicial ?? 70) + (eq.espardenyada?.humor ?? -5)));
    ent.dades.espardenyadaFins = ctx.estat.temps.sim + (eq.espardenyada?.durada ?? 10);
    ent.icones = [ICONA.ENFADAT];
    ent.anim = ANIM.ATORDIT;
  }

  /** Tres espardenyades al caiman penjat → el Drac del Patriarca es desperta. */
  _espardenyadaDrac(decorat) {
    const { ctx } = this;
    const eq = ctx.dades.equilibri;
    decorat.dades.espardenyades = (decorat.dades.espardenyades ?? 0) + 1;
    ctx.estat.estadistiques.espardenyades++;
    ctx.bus.emit(EV.MA_BUFETADA, { id: decorat.id });
    ctx.bus.emit(EV.SO, { nom: 'bufetada', x: decorat.x, z: decorat.z });
    ctx.bus.emit(EV.FX, { tipus: 'estrelles', x: decorat.x, y: 0.8, z: decorat.z });
    const limit = eq.monstres?.drac_patriarca?.espardenyadesPerDespertar ?? 3;
    if (decorat.dades.espardenyades < limit) return;
    const st = eq.monstres.drac_patriarca;
    const { x, z, rot } = decorat;
    ctx.entitats.eliminar(decorat.id);
    const drac = ctx.entitats.crear(MONSTRE.DRAC, {
      x, z, rot, vida: st.vida, vidaMax: st.vida,
      anim: ANIM.CELEBRAR, icones: [ICONA.NIVELL],
      dades: { humor: eq.necessitats?.humorInicial ?? 70 },
    });
    ctx.estat.estadistiques.dracDespert = true;
    ctx.bus.emit(EV.FX, { tipus: 'fum', x, y: 0.6, z });
    ctx.bus.emit(EV.CINEMATICA, { nom: 'drac' });
    ctx.bus.emit(EV.CAMERA_SACSEJAR, { intensitat: 0.8, durada: 1.2 });
    ctx.bus.emit(EV.MENTORA, { clau: 'mentora.drac', prioritat: 3 });
    ctx.bus.emit(EV.SO, { nom: 'nivell', x, z });
    ctx.log('jugabilitat.ordres', 'drac despert', drac.id);
  }

  /** Espardenyada amb la Mà buida. */
  espardenyada(ent) {
    if (!ent) return;
    if (ent.tipus === DECORAT.DRAC_PENJAT) { this._espardenyadaDrac(ent); return; }
    if (ent.categoria !== CATEGORIA.MONSTRE || ent.bandol !== BANDOL.MONSTRES) return;
    const butonis = this.ctx.serveis.obtenir('joc.butonis');
    if (ent.tipus === MONSTRE.BUTONI && butonis) butonis.aplicarEspardenyada(ent);
    else this._espardenyadaGenerica(ent);
  }

  /** Delega `MODE.TRAMPA` a `joc.trampes.construir`; si el servei no hi és, no-op. */
  _construirTrampa(tipus, x, z) {
    if (!tipus) return null;
    const trampes = this.ctx.serveis.obtenir('joc.trampes');
    if (typeof trampes?.construir !== 'function') return null;
    return trampes.construir(tipus, x, z);
  }

  /** Delega `MODE.PORTA` a `joc.portes.construir`; si el servei no hi és, no-op. */
  _construirPorta(tipus, x, z) {
    if (!tipus) return null;
    const portes = this.ctx.serveis.obtenir('joc.portes');
    if (typeof portes?.construir !== 'function') return null;
    return portes.construir(tipus, x, z);
  }

  /** Delega `MODE.ENCANTERI` a `joc.encanteris.llancar` (`llançar`); si no hi és, no-op. */
  _llancarEncanteri(tipus, x, z) {
    if (!tipus) return false;
    const encanteris = this.ctx.serveis.obtenir('joc.encanteris');
    const fn = encanteris?.llancar ?? encanteris?.['llançar'];
    if (typeof fn !== 'function') return false;
    return fn.call(encanteris, tipus, x, z);
  }

  /** Ven sala, trampa o porta en una casella. */
  _vendreCasella(x, z) {
    const { ctx } = this;
    const construccio = ctx.serveis.obtenir('joc.construccio');
    if (construccio?.vendre?.(x, z)) return true;
    const objecte = ctx.entitats.filtre((e) => (e.categoria === CATEGORIA.TRAMPA
      || e.categoria === CATEGORIA.PORTA || e.tipus === ITEM.PLANOL)
      && Math.floor(e.x) === x && Math.floor(e.z) === z)[0] ?? null;
    if (!objecte) return false;
    if (objecte.categoria === CATEGORIA.PORTA) {
      const portes = ctx.serveis.obtenir('joc.portes');
      if (portes?.vendre?.(objecte)) return true;
    }
    const trampes = ctx.serveis.obtenir('joc.trampes');
    return !!trampes?.vendre?.(objecte);
  }

  /** Clic esquerre sobre una entitat. */
  _clicEsquerreEntitat(ent, mods) {
    const { ctx } = this;
    const mode = ctx.estat.jugador.mode;
    if (mode !== MODE.MA) {
      const c = casellaDe(ent);
      this._clicCasella({ x: c.x, z: c.z, boto: 0, mods });
      return;
    }
    if (ent.tipus === ITEM.CARAMELS) { this.prendrePila(ent); return; }
    if (ent.categoria === CATEGORIA.PORTA) {
      ctx.serveis.obtenir('joc.portes')?.alternar?.(ent);
      return;
    }
    // L2: la Mà també pot agafar monstres grans i estabornits per a rescatar-los.
    const ma = ctx.serveis.obtenir('joc.ma');
    if (ma?.potAgafar(ent)) { ma.agafar(ent); return; }
    const butonis = ctx.serveis.obtenir('joc.butonis');
    if (butonis?.potAgafar(ent)) butonis.agafar(ent);
  }

  /** Clic dret sobre una entitat. */
  _clicDretEntitat(ent) {
    const { ctx } = this;
    if (ctx.estat.jugador.mode !== MODE.MA) { this.cancelarMode(); return; }
    const ma = ctx.estat.jugador.ma;
    if (ma.length) {
      const portat = ctx.entitats.get(ma[ma.length - 1]);
      const c = casellaDe(ent);
      const maServei = ctx.serveis.obtenir('joc.ma');
      const butonis = ctx.serveis.obtenir('joc.butonis');
      if (portat && (maServei?.deixar(portat, c.x, c.z) || butonis?.deixar(portat, c.x, c.z))) return;
      ctx.bus.emit(EV.SO, { nom: 'error' });
      return;
    }
    this.espardenyada(ent);
  }

  /** Clic sobre una casella (o delegat des d'una entitat quan el mode no és la Mà). */
  _clicCasella({ x, z, boto, mods }) {
    const { ctx } = this;
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    const cx = Math.floor(x);
    const cz = Math.floor(z);
    const mode = ctx.estat.jugador.mode;
    const tipus = ctx.estat.jugador.modeTipus;
    const construccio = ctx.serveis.obtenir('joc.construccio');
    const dret = boto === 2;

    if (dret) {
      if (mode === MODE.MA) {
        const ma = ctx.estat.jugador.ma;
        if (ma.length) {
          const ent = ctx.entitats.get(ma[ma.length - 1]);
          const maServei = ctx.serveis.obtenir('joc.ma');
          const butonis = ctx.serveis.obtenir('joc.butonis');
          if (ent && (maServei?.deixar(ent, cx, cz) || butonis?.deixar(ent, cx, cz))) return;
          ctx.bus.emit(EV.SO, { nom: 'error' });
        }
        return;
      }
      this.cancelarMode();
      return;
    }

    if (boto !== 0) return;
    switch (mode) {
      case MODE.MA: {
        const pila = this.pilaA(cx, cz);
        if (pila && mods?.alt !== true) { this.prendrePila(pila); return; }
        const portes = ctx.serveis.obtenir('joc.portes');
        const porta = portes?.a?.(cx, cz);
        if (porta && mods?.alt !== true) { portes.alternar?.(porta); return; }
        if (this.marcar(cx, cz, !ctx.mapa.marcat(cx, cz))) {
          ctx.bus.emit(EV.SO, { nom: 'clic' });
        }
        break;
      }
      case MODE.SALA:
        if (tipus) {
          if (mods?.shift === true || ctx.estat?.jugador?.segell3x3 === true) {
            this.construirRectangle(tipus, cx - 1, cz - 1, cx + 1, cz + 1);
          } else {
            construccio?.construir(tipus, cx, cz);
          }
        }
        break;
      case MODE.TRAMPA:
        this._construirTrampa(tipus, cx, cz);
        break;
      case MODE.PORTA:
        this._construirPorta(tipus, cx, cz);
        break;
      case MODE.ENCANTERI:
        this._llancarEncanteri(tipus, cx, cz);
        break;
      case MODE.VENDRE:
        if (!this._vendreCasella(cx, cz)) ctx.bus.emit(EV.SO, { nom: 'error' });
        break;
      default:
        break;
    }
  }

  /** Arrossegament: rectangle de marques o de sales. */
  _arrossegar({ x0, z0, x1, z1, boto }) {
    if (boto !== 0) return;
    const mode = this.ctx.estat.jugador.mode;
    const tipus = this.ctx.estat.jugador.modeTipus;
    if (mode === MODE.MA) { this.marcarRectangle(x0, z0, x1, z1); return; }
    if (mode === MODE.SALA && tipus) this.construirRectangle(tipus, x0, z0, x1, z1);
  }

  /** Subscriu l'entrada del MOTOR i la sincronització de mode al bus. */
  instalar() {
    const { bus } = this.ctx;
    bus.on(EV.MODE_CANVI, (dades) => {
      if (!dades || typeof dades.mode !== 'string') return;
      const j = this.ctx.estat.jugador;
      if (j.mode === dades.mode && j.modeTipus === (dades.tipus ?? null)) return;
      j.mode = dades.mode;
      j.modeTipus = dades.tipus ?? null;
    });
    bus.on(EV.CLIC_CASELLA, (dades) => this._clicCasella(dades));
    bus.on(EV.ARROSSEGAR, (dades) => this._arrossegar(dades));
    bus.on(EV.CLIC_ENTITAT, ({ id, boto, mods }) => {
      const ent = this.ctx.entitats.get(id);
      if (!ent) return;
      if (boto === 2) this._clicDretEntitat(ent);
      else if (boto === 0) this._clicEsquerreEntitat(ent, mods);
    });
  }
}

const ordres = {
  id: 'jugabilitat.ordres',
  contracte: VERSIO_CONTRACTE,

  /** @param {object} ctx */
  init(ctx) {
    this.api = new Ordres(ctx);
    ctx.serveis.registrar('joc.ordres', this.api);
    this.api.instalar();
  },
};

export default ordres;
