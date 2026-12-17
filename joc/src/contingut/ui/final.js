/**
 * La Cremà i la derrota amb pantalles pintades (FETS · L4 + I15).
 * ---------------------------------------------------------------
 * Conserva íntegra l'arquitectura d'I3 (pantalla 'final' registrada a `base`,
 * bunyols des de `fi.bunyols.<n>`, estadístiques vives de `ctx.estat`, flames
 * CSS i celebració via `EV.FX`) i hi integra `pant_crema` i `pant_derrota`
 * (més `ui_bunyol_ple` / `ui_bunyol_buit` i `ui_sanefa` quan existixen), amb
 * degradació silenciosa al CSS si cap recurs no està disponible o si `#ui` no hi és.
 */
import {
  EV, FX, CATEGORIA, HORA_INICI, VERSIO_CONTRACTE,
} from '../../nucli/contracte.js';
import { tornarAProvar } from './reintentar.js';
import { rutaAmbNivell } from './mapa_porta.js';

const EXT_IMG = '.webp';

/** Fitxers pintats de la pantalla final (`joc/recursos/pantalles/` i `ui/`). */
/**
 * Hi ha Cremà en la victòria d'este nivell? **La mateixa regla de dades que P2**
 * (`PROGRES` v301: «un nivell d'onades mai acaba en Cremà»), en el mateix orde:
 *   1. si el nivell diu `final.cinematica`, mana (null = sense Cremà);
 *   2. si no, un nivell d'onades NO té Cremà;
 *   3. si no, tot com sempre (el Micalet continua cremant).
 */
export function hiHaCremà(nivell) {
  const f = nivell?.final;
  if (f && Object.prototype.hasOwnProperty.call(f, 'cinematica')) return f.cinematica !== null;
  const onades = nivell?.victoria?.onades ?? nivell?.objectiu?.onades
    ?? (Array.isArray(nivell?.onades) ? nivell.onades.length : 0);
  return !(Number(onades) > 0);
}

/**
 * Quina làmina de fons toca? **Font única de la decisió** (M-05b + M-05c).
 *   1. si el nivell declarara `final.pantalla`, mana el nivell;
 *   2. si no, la de sempre: victòria -> `pant_crema`, derrota -> `pant_derrota`.
 * No s'infereix res d'«este nivell té onades» per a l'ART: Peníscola en té tres
 * i no és Morella. `pant_festa` només si un nivell la demana.
 */
export function clauFonsFinal(ctx, guanyat) {
  const nivell = ctx?.dades?.nivell ?? null;
  const propia = guanyat ? nivell?.final?.pantalla : null;
  if (typeof propia === 'string' && propia.trim()) return propia.trim();
  return guanyat ? IMATGES_FINAL.victoria : IMATGES_FINAL.derrota;
}

export const IMATGES_FINAL = Object.freeze({
  victoria: 'pant_crema',
  derrota: 'pant_derrota',
  festa: 'pant_festa',
  bunyolPle: 'ui_bunyol_ple',
  bunyolBuit: 'ui_bunyol_buit',
  sanefa: 'ui_sanefa',
});

/**
 * Resol la URL relativa d'un recurs d'interfície (`joc/recursos/<carpeta>/`).
 * @param {string} carpeta
 * @param {string} nomBase
 * @returns {string}
 */
export function urlRecursFinal(carpeta, nomBase) {
  const net = String(nomBase || '').trim();
  if (!net) return '';
  const fitxer = net.endsWith(EXT_IMG) ? net : net + EXT_IMG;
  return new URL(`../../../recursos/${carpeta}/${fitxer}`, import.meta.url).href;
}

/** Màxim de bunyols segons les claus de text disponibles. */
function maximBunyols(ctx) {
  const textos = ctx?.dades?.textos ?? {};
  const numeros = Object.keys(textos)
    .filter((k) => /^fi\.bunyols\.\d+$/.test(k))
    .map((k) => Number(k.slice('fi.bunyols.'.length)));
  return numeros.length ? Math.max(...numeros) : 0;
}

/** Files d'estadístiques: etiqueta de ctx.t() i valor d'estat. */
function filesEstadistiques(ctx, dades) {
  const s = Object.assign({}, ctx.estat?.estadistiques, dades?.estadistiques ?? {});
  const hores = Math.max(0, Math.floor((ctx.estat?.temps?.hora ?? HORA_INICI) - HORA_INICI));
  const minuts = Math.floor(ctx.estat?.temps?.minut ?? 0);
  const sales = ctx.sales?.totes?.()?.length ?? 0;
  const files = [
    ['fi.est.temps', ctx.t('ui.hora', {
      h: String(hores).padStart(2, '0'), m: String(minuts).padStart(2, '0'),
    })],
    ['fi.est.caramels_cavats', s.caramelsCavats ?? 0],
    ['fi.est.caramels_robats', s.caramelsRobats ?? 0],
    ['fi.est.xiquets_reformats', s.xiquetsReformats ?? 0],
    ['fi.est.espardenyades', s.espardenyades ?? 0],
    ['fi.est.invasors_derrotats', s.invasorsDerrotats ?? 0],
    ['fi.est.onades', ctx.estat?.nivell?.onada ?? 0],
    ['fi.est.sales', sales],
  ];
  if (s.dracDespert) files.push(['fi.est.drac', ctx.t('monstre.drac_patriarca.nom')]);
  const preferit = monstrePreferit(ctx);
  if (preferit) files.push(['fi.est.monstre_preferit', preferit]);
  return files;
}

/** Monstre amb més nivell, o null si no n'hi ha. */
function monstrePreferit(ctx) {
  const e = ctx?.entitats;
  if (!e) return null;
  let millor = null;
  const llista = typeof e.perCategoria === 'function'
    ? e.perCategoria(CATEGORIA.MONSTRE) : [];
  for (const x of llista ?? []) {
    if (!millor || (x.nivell ?? 1) > (millor.nivell ?? 1)) millor = x;
  }
  if (!millor?.tipus) return null;
  const clau = `monstre.${millor.tipus}.nom`;
  return ctx.t?.te?.(clau) ? ctx.t(clau) : null;
}

const modul = {
  id: 'contingut.ui.final',
  contracte: VERSIO_CONTRACTE,

  /** @param {object} ctx */
  init(ctx) {
    this.ctx = ctx;
    this.doc = ctx?.doc ?? (typeof document !== 'undefined' ? document : null);
    const teUI = !this.doc?.getElementById || !!this.doc.getElementById('ui') || !!this.doc.getElementById('fets-pantalla');
    this.arrel = teUI ? (this.doc?.getElementById?.('fets-pantalla') ?? null) : null;
    this.servei = ctx?.serveis?.obtenir?.('ui') ?? null;
    this._estatImatges = new Map();
    if (!this.arrel || !this.servei) return;
    this.servei.registrarPantalla?.('final', (dades) => this.pintar(dades));
  },

  /** Celebra la Cremà amb uns pocs efectes; ningú decidix res amb EV.FX. */
  celebrar() {
    const { ctx } = this;
    if (!ctx?.bus?.emit) return;
    const perola = ctx.dades?.nivell?.perola ?? { x: 0, z: 0 };
    /* M-05c · CAIXA 01/11 · La Cremà no es llança a tots els nivells: si el nivell
       no en té (P2), es celebra amb confeti, estreles i caramels i cap foc
       (observació d'ELENA2). */
    const crema = hiHaCremà(ctx.dades?.nivell);
    const efectes = crema
      ? ['foc', 'explosio', 'confeti', 'estrelles']
      : ['confeti', 'estrelles', 'caramels'];
    for (const tipus of efectes) {
      if (!FX.includes(tipus)) continue;
      ctx.bus.emit(EV.FX, {
        tipus, x: perola.x + 0.5, y: 1, z: perola.z + 0.5,
        escala: 1, color: tipus === 'foc' ? 0xff8a1f : 0x7b3fa0,
      });
    }
  },

  /** Aplica `pant_crema` o `pant_derrota` al fons de `#fets-pantalla` si existixen. */
  aplicarFonsFinal(arrel, guanyat) {
    if (!arrel?.style || !this.doc?.createElement) return;
    /* M-05 · CAIXA 01/11 · La làmina de la victòria la pot fixar el NIVELL:
       a Morella la festa és el Sexenni i no pot eixir una falla cremant.
       `nivell.final.pantalla` és el nom del fitxer de `recursos/pantalles/`
       (sense `.png`). Sense clau al nivell, tot queda com estava. */
    const pantallaNivell = guanyat ? this.ctx?.dades?.nivell?.final?.pantalla : null;
    const clau = typeof pantallaNivell === 'string' && pantallaNivell.trim()
      ? pantallaNivell.trim()
      : (guanyat ? IMATGES_FINAL.victoria : IMATGES_FINAL.derrota);
    const url = urlRecursFinal('pantalles', clau);
    const vel = guanyat
      ? 'radial-gradient(ellipse at center, rgba(42, 20, 12, 0.42) 0%, rgba(18, 11, 24, 0.88) 100%)'
      : 'radial-gradient(ellipse at center, rgba(26, 16, 36, 0.52) 0%, rgba(12, 8, 18, 0.92) 100%)';

    if (this._estatImatges.get(clau) === false) {
      arrel.style.backgroundImage = '';
      if (arrel.dataset) delete arrel.dataset.pantallaPintada;
      return;
    }

    arrel.style.backgroundImage = `${vel}, url("${url}")`;
    arrel.style.backgroundSize = 'cover';
    arrel.style.backgroundPosition = 'center center';
    arrel.style.backgroundRepeat = 'no-repeat';
    if (arrel.dataset) arrel.dataset.pantallaPintada = clau;

    if (this._estatImatges.get(clau) === true) return;
    const sonda = this.doc.createElement('img');
    if (typeof sonda.addEventListener === 'function') {
      sonda.addEventListener('load', () => {
        this._estatImatges.set(clau, true);
      });
      sonda.addEventListener('error', () => {
        this._estatImatges.set(clau, false);
        if (arrel.dataset?.pantallaPintada === clau) {
          arrel.style.backgroundImage = '';
          delete arrel.dataset.pantallaPintada;
        }
      });
    }
    sonda.src = url;
  },

  /** Inserix la làmina il·lustrada de la Cremà o la derrota a dalt de la targeta. */
  afegirLaminaFinal(cos, guanyat) {
    if (!this.doc?.createElement) return;
    /* M-05c · CAIXA 01/11 · Si el nivell ja ha posat el SEU fons (`final.pantalla`), ací
       no se'n pinta un altre: eixa era la làmina de `pant_crema` que tapava la festa de
       Morella (observació d'ELENA2). Sense clau al nivell, tot queda com estava. */
    if (guanyat && this.ctx?.dades?.nivell?.final?.pantalla) return;
    const clau = guanyat ? IMATGES_FINAL.victoria : IMATGES_FINAL.derrota;
    const marcImg = this.doc.createElement('div');
    marcImg.className = 'fets-final-ilustracio';
    marcImg.setAttribute('aria-hidden', 'true');
    if (marcImg.style) {
      marcImg.style.maxWidth = '28rem';
      marcImg.style.margin = '0 auto 0.65rem';
      marcImg.style.borderRadius = '4px';
      marcImg.style.overflow = 'hidden';
      marcImg.style.border = guanyat ? '1px solid #ff8a1faa' : '1px solid #9b5fc088';
      marcImg.style.boxShadow = '0 0.35rem 1.1rem rgba(0, 0, 0, 0.55)';
      marcImg.style.display = this._estatImatges.get(clau) === false ? 'none' : 'block';
    }
    const img = this.doc.createElement('img');
    img.alt = '';
    img.decoding = 'async';
    if (img.style) {
      img.style.display = 'block';
      img.style.width = '100%';
      img.style.height = 'auto';
      img.style.maxHeight = '10.5rem';
      img.style.objectFit = 'cover';
    }
    if (typeof img.addEventListener === 'function') {
      img.addEventListener('load', () => {
        this._estatImatges.set(clau, true);
        if (marcImg.style) marcImg.style.display = 'block';
      });
      img.addEventListener('error', () => {
        this._estatImatges.set(clau, false);
        if (marcImg.style) marcImg.style.display = 'none';
      });
    }
    img.src = urlRecursFinal('pantalles', clau);
    marcImg.appendChild(img);
    cos.appendChild(marcImg);
  },

  /** Enriquix una insígnia de bunyol amb `ui_bunyol_ple` / `ui_bunyol_buit` si carreguen. */
  vestirBunyolPintat(bunyolEl, aconseguit) {
    if (!bunyolEl?.style || !this.doc?.createElement) return;
    const clau = aconseguit ? IMATGES_FINAL.bunyolPle : IMATGES_FINAL.bunyolBuit;
    if (this._estatImatges.get(clau) === false) return;
    const url = urlRecursFinal('ui', clau);
    const aplicar = () => {
      bunyolEl.style.backgroundImage = `url("${url}")`;
      bunyolEl.style.backgroundSize = 'contain';
      bunyolEl.style.backgroundPosition = 'center';
      bunyolEl.style.backgroundRepeat = 'no-repeat';
      bunyolEl.style.backgroundColor = 'transparent';
      bunyolEl.style.border = 'none';
      bunyolEl.style.boxShadow = 'none';
    };
    if (this._estatImatges.get(clau) === true) {
      aplicar();
      return;
    }
    const sonda = this.doc.createElement('img');
    if (typeof sonda.addEventListener === 'function') {
      sonda.addEventListener('load', () => {
        this._estatImatges.set(clau, true);
        aplicar();
      });
      sonda.addEventListener('error', () => {
        this._estatImatges.set(clau, false);
      });
    }
    sonda.src = url;
  },

  /** Pinta la pantalla final. */
  pintar(dades = {}) {
    const { ctx, arrel, doc, servei } = this;
    if (!arrel || !doc) return;
    const t = (clau, p) => ctx.t(clau, p);
    const guanyat = dades.resultat === 'victoria';
    arrel.classList.add('oberta');
    /* IAGUS 01/11 · R31 · a 1280×720 el contingut (làmina + títol + 8 línies
       d'estadístiques + botons) és més alt que la finestra i, amb `place-items:center`,
       els botons queden FORA de la vista i no hi ha desplaçament: no es pot tornar a
       jugar. Es fa desplaçable i alineada a dalt. (El `display:none` en línia ja s'arregla
       a `ui/menus.js` › PORTER.) */
    if (arrel.style) {
      arrel.style.overflowY = 'auto';
      arrel.style.alignItems = 'start';
      arrel.style.paddingTop = '0.5rem';
      arrel.style.boxSizing = 'border-box';
    }
    // M-05c: la Cremà és del nivell, no de tota victòria (regla P2).
    const crema = guanyat && hiHaCremà(this.ctx?.dades?.nivell);
    arrel.classList.toggle('fets-crema', crema);
    this.aplicarFonsFinal(arrel, guanyat);

    const marc = doc.createElement('div');
    marc.className = `fets-final fets-marc${guanyat ? ' fets-final-victoria' : ''}`;
    if (marc.style) {
      marc.style.backgroundColor = 'rgba(26, 16, 36, 0.88)';
    }
    if (crema) {
      const flames = doc.createElement('div');
      flames.className = 'fets-final-flames';
      flames.setAttribute('aria-hidden', 'true');
      marc.appendChild(flames);
    }
    const sanefa = doc.createElement('div');
    sanefa.className = 'fets-sanefa';
    if (sanefa.style) {
      sanefa.style.backgroundImage = `url("${urlRecursFinal('ui', IMATGES_FINAL.sanefa)}")`;
      sanefa.style.backgroundRepeat = 'repeat-x';
      sanefa.style.backgroundSize = 'auto 100%';
    }
    marc.appendChild(sanefa);
    const cos = doc.createElement('div');
    cos.className = 'fets-final-cos';
    marc.appendChild(cos);

    this.afegirLaminaFinal(cos, guanyat);

    /* IAGUS 31/10 · M-05 · Si el nivell té text propi (`nivell.<id>.victoria[.titol]`
       o `nivell.<id>.derrota[.titol]`) s'usa eixe; si no, el genèric de sempre. Els
       textos de Morella ja existixen a `textos_va.json` des de B13 i no s'usaven. */
    const tt = (clauGen, sufix) => {
      const id = ctx?.dades?.nivell?.id ?? ctx?.estat?.nivell?.id ?? null;
      if (id) {
        const clau = `nivell.${id}.${sufix}`;
        if (ctx?.t?.te?.(clau)) return ctx.t(clau);
      }
      return t(clauGen);
    };
    const h1 = doc.createElement('h1');
    h1.textContent = tt(guanyat ? 'fi.victoria.titol' : 'fi.derrota.titol', guanyat ? 'victoria.titol' : 'derrota.titol');
    cos.appendChild(h1);
    const h2 = doc.createElement('h2');
    h2.textContent = tt(guanyat ? 'fi.victoria.text' : 'fi.derrota.text', guanyat ? 'victoria' : 'derrota');
    cos.appendChild(h2);

    if (guanyat) {
      const maxim = maximBunyols(ctx);
      const obtinguts = Math.max(0, Math.min(maxim, Math.floor(dades.bunyols ?? 0)));
      const subtitol = doc.createElement('h3');
      subtitol.textContent = t('fi.bunyols.titol');
      cos.appendChild(subtitol);
      const fila = doc.createElement('div');
      fila.className = 'fets-bunyols';
      for (let i = 0; i < maxim; i++) {
        const aconseguit = i < obtinguts;
        const bunyol = doc.createElement('span');
        bunyol.className = `fets-bunyol${aconseguit ? ' aconseguit' : ''}`;
        bunyol.setAttribute('aria-hidden', 'true');
        this.vestirBunyolPintat(bunyol, aconseguit);
        fila.appendChild(bunyol);
      }
      cos.appendChild(fila);
      const compte = doc.createElement('p');
      compte.textContent = t('fi.bunyols', { n: obtinguts });
      cos.appendChild(compte);
      const clauGrau = `fi.bunyols.${obtinguts}`;
      const grau = doc.createElement('p');
      grau.className = 'fets-final-grau';
      grau.textContent = ctx.t.te(clauGrau) ? t(clauGrau) : '';
      cos.appendChild(grau);

      if (Number.isInteger(dades.estrelles) && dades.estrelles >= 1) {
        const guanyades = Math.max(1, Math.min(3, dades.estrelles));
        const filaEst = doc.createElement('div');
        filaEst.className = 'fets-final-estrelles';
        filaEst.setAttribute?.('aria-label', `${guanyades} / 3`);
        for (let i = 0; i < 3; i++) {
          const est = doc.createElement('span');
          const aconseguida = i < guanyades;
          est.className = `fets-final-estrela${aconseguida ? ' aconseguida' : ''}`;
          est.textContent = aconseguida ? '★' : '☆';
          if (est.style) est.style.animationDelay = `${i * 0.14}s`;
          filaEst.appendChild(est);
        }
        cos.appendChild(filaEst);
      }
      this.celebrar();
    }

    const titolEst = doc.createElement('h3');
    titolEst.textContent = t('fi.est.titol');
    cos.appendChild(titolEst);
    const taula = doc.createElement('div');
    taula.className = 'fets-final-est';
    for (const [clau, valor] of filesEstadistiques(ctx, dades)) {
      const fila = doc.createElement('div');
      fila.className = 'fets-final-est-fila';
      const etiqueta = doc.createElement('span');
      etiqueta.textContent = t(clau);
      const xifra = doc.createElement('span');
      xifra.textContent = String(valor);
      fila.appendChild(etiqueta);
      fila.appendChild(xifra);
      taula.appendChild(fila);
    }
    cos.appendChild(taula);

    const botons = doc.createElement('div');
    botons.className = 'fets-menu-botons';
    const boto = (clau, accio, secundari = false, id = null, textDirecte = null) => {
      const b = doc.createElement('button');
      b.type = 'button';
      if (id) b.id = id;
      if (secundari) b.className = 'secundari';
      b.textContent = textDirecte ?? t(clau);
      b.addEventListener('click', accio);
      botons.appendChild(b);
    };
    const campanya = ctx?.serveis?.obtenir?.('joc.campanya') ?? null;
    const dadesCamp = ctx?.dades?.campanya ?? null;
    if (guanyat && (campanya || dadesCamp)) {
      const poblesCamp = dadesCamp?.nivells
        ?? (typeof campanya?.nivells === 'function' ? campanya.nivells() : campanya?.nivells)
        ?? [];
      const idActual = ctx?.dades?.nivell?.id ?? ctx?.estat?.nivell?.id ?? null;
      const nivellActual = Array.isArray(poblesCamp)
        ? poblesCamp.find((n) => n?.id === idActual) ?? null
        : null;
      const seguentId = nivellActual?.desbloqueja ?? null;
      const seguentNivell = seguentId && Array.isArray(poblesCamp)
        ? poblesCamp.find((n) => n?.id === seguentId) ?? null
        : null;
      if (seguentId) {
        const bSeguent = doc.createElement('button');
        bSeguent.type = 'button';
        bSeguent.id = 'fets-final-seguent';
        bSeguent.textContent = `Següent poble: ${seguentNivell?.nom ?? seguentId} →`;
        bSeguent.addEventListener('click', () => {
          if (typeof window !== 'undefined' && typeof window.location?.assign === 'function') {
            window.location.assign(rutaAmbNivell(seguentId));
          } else {
            const pobles = dadesCamp?.nivells ?? campanya?.nivells?.() ?? null;
            const progres = campanya?.estat?.() ?? ctx?.dades?.progresCampanya ?? null;
            servei.mostrar?.('mapa', { pobles, progres });
          }
        });
        botons.appendChild(bSeguent);
      }
      const bMapa = doc.createElement('button');
      bMapa.type = 'button';
      bMapa.id = 'fets-final-mapa';
      bMapa.textContent = ctx?.t?.te?.('menu.mapa') ? t('menu.mapa') : 'Tria un poble';
      bMapa.addEventListener('click', () => {
        const pobles = dadesCamp?.nivells ?? campanya?.nivells ?? null;
        const progres = campanya?.estat?.() ?? ctx?.dades?.progresCampanya ?? null;
        servei.mostrar?.('mapa', { pobles, progres });
      });
      botons.appendChild(bMapa);
    }
    boto('fi.tornar', () => tornarAProvar());
    boto('fi.credit', () => servei.mostrar('credits'), true);
    boto('menu.eixir', () => servei.mostrar('menu'), true);
    cos.appendChild(botons);
    arrel.replaceChildren(marc);
  },
};

export default modul;
