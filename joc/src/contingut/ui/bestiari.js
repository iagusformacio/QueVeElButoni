/**
 * Bestiari de monstres, invasors i llocs amb il·lustracions (FETS · L4 + I16).
 * ----------------------------------------------------------------------------
 * Conserva íntegra l'arquitectura d'I2 (nom, descripció, estadístiques vives
 * d'equilibri, fets verificats amb enllaç a la font, ocultació fins a la
 * primera aparició i repassada periòdica per a cobrir P0-03) i hi integra:
 *   - Il·lustracions de cos sencer `best_<id>.png` (`340×512` RGBA): en color
 *     quan la criatura ja s'ha vist, i com a silueta fosca real quan encara
 *     resta per descobrir.
 *   - Segell de cera «vist» (`best_segell.png`) a les fitxes descobertes.
 *   - Làmina de colla (`best_colla.png`) a la pestanya de Tots Sants i fons
 *     de pergamí fosc (`best_fons_pergami.png`) + sanefa (`ui_sanefa.png`),
 *     amb degradació silenciosa al CSS original d'I2 si cap imatge no hi és.
 */
import {
  EV, CATEGORIA, CATEGORIA_DE_TIPUS, VERSIO_CONTRACTE,
} from '../../nucli/contracte.js';
import { fitxaPors, liniesPors, titolPors } from './pors_fitxa.js'; // R19-5D

const PREFIX_VIST = 'contingut.bestiari.vist.';
const PERIODE_REPASSADA = 1;
const EXT_IMG = '.webp';

const PESTANYES = Object.freeze([
  { id: 'monstres', clau: 'bestiari.monstres' },
  { id: 'invasors', clau: 'bestiari.invasors' },
  { id: 'llocs', clau: 'bestiari.llocs' },
  { id: 'tots_sants', clau: 'bestiari.tots_sants' },
]);

/** Recursos pintats del bestiari (`joc/recursos/bestiari/` i `ui/`). */
export const IMATGES_BESTIARI = Object.freeze({
  segell: 'best_segell',
  pergami: 'best_fons_pergami',
  colla: 'best_colla',
  sanefa: 'ui_sanefa',
  pestanya: 'ui_pestanya',
  pestanyaActiva: 'ui_pestanya_activa',
});

/**
 * Resol la URL d'un recurs pintat relativa a este mòdul (`joc/recursos/<carpeta>/`).
 * @param {string} carpeta
 * @param {string} nomBase
 * @returns {string}
 */
export function urlRecursBestiari(carpeta, nomBase) {
  const net = String(nomBase || '').trim();
  if (!net) return '';
  const fitxer = net.endsWith(EXT_IMG) ? net : net + EXT_IMG;
  return new URL(`../../../recursos/${carpeta}/${fitxer}`, import.meta.url).href;
}

/** Retorna el nom base de la il·lustració de cos sencer d'una entrada, o null. */
export function nomIlustracioEntrada(entrada) {
  if (!entrada?.id) return null;
  if (entrada.grup === 'monstres' || entrada.grup === 'invasors') {
    return `best_${entrada.id}`;
  }
  if (entrada.grup === 'tots_sants') {
    return IMATGES_BESTIARI.colla;
  }
  return null;
}

/** És monstre o invasor segons l'equilibri i el contracte. */
function esMonstre(ctx, tipus) {
  if (ctx?.dades?.equilibri?.monstres?.[tipus]) return true;
  if (ctx?.dades?.equilibri?.herois?.[tipus]) return false;
  return CATEGORIA_DE_TIPUS[tipus] === CATEGORIA.MONSTRE;
}

/** Claus de text per al nom i la descripció d'una entrada. */
function clausText(grup, id, esMonstreGrup) {
  if (grup === 'llocs') return { nom: `llocs.${id}.nom`, desc: null };
  if (grup === 'tots_sants') return { nom: 'llocs.tots_sants.nom', desc: null };
  const prefix = esMonstreGrup ? 'monstre' : 'heroi';
  return { nom: `${prefix}.${id}.nom`, desc: `${prefix}.${id}.desc` };
}

/** Estadístiques des d'equilibri; cap xifra escrita a mà. */
function estadistiques(ctx, id, monstre) {
  const eq = ctx?.dades?.equilibri ?? {};
  const d = (monstre ? eq.monstres : eq.herois)?.[id] ?? null;
  if (!d) return [];
  const files = [
    ['bestiari.vida', d.vida],
    ['bestiari.atac', d.atac],
    ['bestiari.velocitat', d.velocitat],
  ];
  if (monstre) files.push(['bestiari.sou', d.sou]);
  return files.filter(([, valor]) => typeof valor === 'number');
}

const modul = {
  id: 'contingut.ui.bestiari',
  contracte: VERSIO_CONTRACTE,

  /** @param {object} ctx */
  init(ctx) {
    this.ctx = ctx;
    this.doc = ctx?.doc ?? (typeof document !== 'undefined' ? document : null);
    const teUI = !this.doc?.getElementById || !!this.doc.getElementById('ui') || !!this.doc.getElementById('fets-pantalla');
    this.arrel = teUI ? (this.doc?.getElementById?.('fets-pantalla') ?? null) : null;
    this.servei = ctx?.serveis?.obtenir?.('ui') ?? null;
    this.pestanya = 'monstres';
    this.acumulat = 0;
    this.obert = false;
    this._estatImatges = new Map();
    if (!this.arrel || !this.servei) return;
    this.servei.registrarPantalla?.('bestiari', (dades) => this.pintar(dades));
    Object.assign(this.servei, {
      bestiari: (dades) => {
        if (this.servei._pantalla === 'bestiari' && !dades?.forcar) this.servei.tancar();
        else this.servei.mostrar('bestiari', dades);
      },
    });
    const marcar = (dades) => this.marcarVist(dades?.tipus);
    for (const ev of [EV.CRIATURA_ARRIBA, EV.INVASOR_NOU, EV.ENTITAT_CREADA]) {
      ctx.bus?.on?.(ev, marcar);
    }
  },

  /** Recorda una criatura vista; repinta només si el bestiari està obert. */
  marcarVist(tipus) {
    if (!tipus || !this.ctx?.dades?.bestiari?.criatures?.[tipus]) return;
    const clau = PREFIX_VIST + tipus;
    if (this.ctx.estat.flags[clau]) return;
    this.ctx.estat.flags[clau] = true;
    if (this.obert && this.servei?._pantalla === 'bestiari') this.pintar();
  },

  /** Repassa les entitats ja presents (cobreix P0-03). */
  repassarEntitats() {
    const E = this.ctx?.entitats;
    if (!E) return;
    for (const cat of [CATEGORIA.MONSTRE, CATEGORIA.HEROI]) {
      const llista = typeof E.perCategoria === 'function' ? E.perCategoria(cat) : [];
      for (const e of llista ?? []) this.marcarVist(e.tipus);
    }
  },

  /** @param {number} dt */
  frame(dt) {
    if (!this.servei) return;
    this.acumulat = (this.acumulat ?? 0) + dt;
    if (this.acumulat < PERIODE_REPASSADA) return;
    this.acumulat = 0;
    this.repassarEntitats();
  },

  /** Aplica textura suau de pergamí fosc al marc del bestiari si `best_fons_pergami` carrega. */
  vestirPergami(marc) {
    if (!marc?.style || !this.doc?.createElement) return;
    const clau = IMATGES_BESTIARI.pergami;
    if (this._estatImatges.get(clau) === false) return;
    const url = urlRecursBestiari('bestiari', clau);
    const aplicar = () => {
      marc.style.backgroundImage = `linear-gradient(180deg, rgba(26, 16, 36, 0.90), rgba(18, 11, 24, 0.94)), url("${url}")`;
      marc.style.backgroundSize = 'cover';
      marc.style.backgroundPosition = 'center';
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

  /** Construïx la pantalla del bestiari dins de #fets-pantalla. */
  pintar() {
    const { ctx, arrel, doc } = this;
    if (!arrel || !doc) return;
    this.obert = true;
    arrel.classList.add('oberta');
    const t = (clau) => ctx.t(clau);
    const marc = doc.createElement('div');
    marc.className = 'fets-bestiari fets-marc';
    this.vestirPergami(marc);

    const sanefa = doc.createElement('div');
    sanefa.className = 'fets-sanefa';
    if (sanefa.style) {
      sanefa.style.backgroundImage = `url("${urlRecursBestiari('ui', IMATGES_BESTIARI.sanefa)}")`;
      sanefa.style.backgroundRepeat = 'repeat-x';
      sanefa.style.backgroundSize = 'auto 100%';
    }
    marc.appendChild(sanefa);

    const cap = doc.createElement('div');
    cap.className = 'fets-bestiari-cap';
    const titol = doc.createElement('h1');
    titol.textContent = t('bestiari.titol');
    cap.appendChild(titol);
    const subtitol = doc.createElement('p');
    subtitol.textContent = t('bestiari.subtitol');
    cap.appendChild(subtitol);
    const tanca = doc.createElement('button');
    tanca.type = 'button';
    tanca.className = 'fets-bestiari-tanca';
    tanca.textContent = t('bestiari.tancar');
    tanca.addEventListener('click', () => {
      this.obert = false;
      this.servei.tancar();
    });
    cap.appendChild(tanca);
    marc.appendChild(cap);

    const pestanyes = doc.createElement('div');
    pestanyes.className = 'fets-bestiari-pestanyes';
    for (const p of PESTANYES) {
      const activa = p.id === this.pestanya;
      const b = doc.createElement('button');
      b.type = 'button';
      b.className = `fets-pestanya${activa ? ' activa' : ''}`;
      b.textContent = t(p.clau);
      b.addEventListener('click', () => {
        this.pestanya = p.id;
        this.pintar();
      });
      pestanyes.appendChild(b);
    }
    marc.appendChild(pestanyes);

    const llista = doc.createElement('div');
    llista.className = 'fets-bestiari-llista';
    marc.appendChild(llista);
    const entrades = this.entrades();
    for (const entrada of entrades) llista.appendChild(this.fitxa(entrada));
    if (!entrades.length) {
      const buit = doc.createElement('p');
      buit.className = 'fets-buit';
      buit.textContent = t('bestiari.sense_fets');
      llista.appendChild(buit);
    }
    const peu = doc.createElement('div');
    peu.className = 'fets-bestiari-peu';
    peu.textContent = t('credits.fonts.text');
    marc.appendChild(peu);
    arrel.replaceChildren(marc);
  },

  /** Entrades de la pestanya activa amb el seu grup i estat de descoberta. */
  entrades() {
    const { ctx } = this;
    const b = ctx?.dades?.bestiari ?? {};
    const resultat = [];
    if (this.pestanya === 'monstres' || this.pestanya === 'invasors') {
      const vullMonstres = this.pestanya === 'monstres';
      for (const [id, dades] of Object.entries(b.criatures ?? {})) {
        const monstre = esMonstre(ctx, id);
        if (monstre !== vullMonstres) continue;
        resultat.push({
          id, dades, grup: this.pestanya, monstre,
          vist: !!ctx.estat.flags[PREFIX_VIST + id],
          claus: clausText(this.pestanya, id, monstre),
        });
      }
    } else if (this.pestanya === 'llocs') {
      for (const [id, dades] of Object.entries(b.llocs ?? {})) {
        resultat.push({
          id, dades, grup: 'llocs', monstre: false, vist: true,
          claus: clausText('llocs', id, false),
        });
      }
    } else {
      resultat.push({
        id: 'tots_sants', dades: b.tots_sants ?? {}, grup: 'tots_sants',
        monstre: false, vist: true, claus: clausText('tots_sants', 'tots_sants', false),
      });
    }
    return resultat;
  },

  /**
   * Munta la il·lustració de cos sencer (`best_<id>.png` o `best_colla.png`) i el
   * segell de cera `best_segell.png` quan la fitxa ha sigut vista, mantenint el
   * rombe CSS d'I2 si les imatges no estan disponibles.
   */
  muntarIlustracioISegell(article, silueta, entrada) {
    const { doc } = this;
    const clauImg = nomIlustracioEntrada(entrada);
    if (!clauImg || !doc?.createElement) return;

    if (article.style) article.style.position = 'relative';

    if (this._estatImatges.get(clauImg) !== false) {
      const esCriatura = entrada.grup === 'monstres' || entrada.grup === 'invasors';
      const RETRATS_V1_BESTIARI = new Set(['papa_luna', 'tombatossals', 'pasqualet']);
      const img = doc.createElement('img');
      img.className = 'fets-bestiari-ilustracio';
      img.alt = '';
      img.decoding = 'async';
      const activarCosSencer = () => {
        if (silueta.style) {
          silueta.style.width = entrada.grup === 'tots_sants' ? '8.5rem' : (esCriatura ? '5.6rem' : '5.2rem');
          silueta.style.height = entrada.grup === 'tots_sants' ? '5.6rem' : (esCriatura ? '6.4rem' : '7.8rem');
          silueta.style.background = 'rgba(18, 11, 24, 0.55)';
          silueta.style.clipPath = 'none';
          silueta.style.borderRadius = esCriatura ? '8px' : '4px';
          silueta.style.border = entrada.vist
            ? (entrada.monstre ? '1px solid #9b5fc0aa' : '1px solid #ff8a1faa')
            : '1px solid #4b3f57';
          silueta.style.opacity = '1';
          silueta.style.overflow = 'hidden';
          silueta.style.display = 'flex';
          silueta.style.alignItems = 'center';
          silueta.style.justifyContent = 'center';
        }
        if (img.style) {
          img.style.display = 'block';
          img.style.width = '100%';
          img.style.height = '100%';
          img.style.objectFit = esCriatura ? 'cover' : 'contain';
          img.style.filter = entrada.vist
            ? 'none'
            : 'brightness(0) opacity(0.62) drop-shadow(0 0 2px #9b5fc0)';
        }
      };

      const urlPrimaria = esCriatura
        ? (RETRATS_V1_BESTIARI.has(entrada.id)
          ? new URL(`../../../recursos_v1/retrats/retrat_${entrada.id}${EXT_IMG}`, import.meta.url).href
          : urlRecursBestiari('retrats', `retrat_${entrada.id}`))
        : urlRecursBestiari('bestiari', clauImg);
      const urlFallback = esCriatura ? urlRecursBestiari('bestiari', clauImg) : '';
      let provatFallback = false;
      if (img.style) img.style.display = 'none';
      if (this._estatImatges.get(clauImg) === true) {
        activarCosSencer();
      } else if (typeof img.addEventListener === 'function') {
        img.addEventListener('load', () => {
          this._estatImatges.set(clauImg, true);
          activarCosSencer();
        });
        img.addEventListener('error', () => {
          if (!provatFallback && urlFallback) {
            provatFallback = true;
            img.src = urlFallback;
            return;
          }
          this._estatImatges.set(clauImg, false);
          if (img.style) img.style.display = 'none';
        });
      }
      img.src = urlPrimaria;
      silueta.appendChild(img);
    }

    // Segell «vist» (best_segell.png) per a les criatures descobertes.
    const esCriaturaVista = entrada.vist && (entrada.grup === 'monstres' || entrada.grup === 'invasors');
    if (esCriaturaVista && this._estatImatges.get(IMATGES_BESTIARI.segell) !== false) {
      const segell = doc.createElement('img');
      segell.className = 'fets-bestiari-segell';
      segell.alt = '';
      segell.decoding = 'async';
      segell.setAttribute('aria-hidden', 'true');
      const mostrarSegell = () => {
        if (!segell.style) return;
        segell.style.display = 'block';
        segell.style.position = 'absolute';
        segell.style.top = '0.35rem';
        segell.style.right = '0.35rem';
        segell.style.width = '2.2rem';
        segell.style.height = '2.2rem';
        segell.style.objectFit = 'contain';
        segell.style.transform = 'rotate(-10deg)';
        segell.style.pointerEvents = 'none';
        segell.style.zIndex = '2';
      };
      if (segell.style) segell.style.display = 'none';
      if (this._estatImatges.get(IMATGES_BESTIARI.segell) === true) {
        mostrarSegell();
      } else if (typeof segell.addEventListener === 'function') {
        segell.addEventListener('load', () => {
          this._estatImatges.set(IMATGES_BESTIARI.segell, true);
          mostrarSegell();
        });
        segell.addEventListener('error', () => {
          this._estatImatges.set(IMATGES_BESTIARI.segell, false);
          if (segell.style) segell.style.display = 'none';
        });
      }
      segell.src = urlRecursBestiari('bestiari', IMATGES_BESTIARI.segell);
      article.appendChild(segell);
    }
  },

  /** Una fitxa: silueta si no s'ha vist; sinó nom, il·lustració + segell, stats i fets amb la font. */
  fitxa(entrada) {
    const { ctx, doc } = this;
    const t = (clau) => ctx.t(clau);
    const article = doc.createElement('article');
    article.className = `fets-bestiari-fitxa${entrada.vist ? ' vist' : ' no-vist'}`;
    article.dataset.entradaId = entrada.id;
    const silueta = doc.createElement('div');
    silueta.className = 'fets-bestiari-silueta';
    silueta.setAttribute('aria-hidden', 'true');
    article.appendChild(silueta);
    this.muntarIlustracioISegell(article, silueta, entrada);

    const nom = doc.createElement('h3');
    if (entrada.vist) {
      const clau = entrada.claus.nom;
      nom.textContent = ctx.t.te(clau) ? t(clau) : (entrada.dades.nom ?? t('bestiari.desconegut'));
    } else {
      nom.textContent = t('bestiari.no_vist');
    }
    article.appendChild(nom);

    if (!entrada.vist) {
      const p = doc.createElement('p');
      p.textContent = t('bestiari.no_vist.desc');
      article.appendChild(p);
      return article;
    }

    if (entrada.claus.desc && ctx.t.te(entrada.claus.desc)) {
      const desc = doc.createElement('p');
      desc.className = 'fets-bestiari-desc';
      desc.textContent = t(entrada.claus.desc);
      article.appendChild(desc);
    }

    const stats = estadistiques(ctx, entrada.id, entrada.monstre);
    if (stats.length) {
      const titol = doc.createElement('h4');
      titol.textContent = t('bestiari.estadistiques');
      article.appendChild(titol);
      const taula = doc.createElement('div');
      taula.className = 'fets-bestiari-stats';
      for (const [clau, valor] of stats) {
        const fila = doc.createElement('span');
        fila.textContent = `${t(clau)}: ${valor}`;
        taula.appendChild(fila);
      }
      article.appendChild(taula);
    }

    // R19-5D · pors i flaques (les dos direccions, del mateix índex que el motor)
    const fonsPors = fitxaPors(ctx.dades?.equilibri, ctx.dades?.bestiari, entrada.id);
    const titolPorsEl = doc.createElement('h4');
    titolPorsEl.textContent = titolPors((clau) => ctx.t(clau));
    article.appendChild(titolPorsEl);
    const llistaPorsEl = doc.createElement('div');
    llistaPorsEl.className = 'fets-bestiari-pors';
    for (const linia of liniesPors(fonsPors, (clau) => ctx.t(clau))) {
      const fila = doc.createElement('span');
      fila.textContent = linia.text;
      llistaPorsEl.appendChild(fila);
    }
    article.appendChild(llistaPorsEl);

    const fets = entrada.dades?.fets ?? [];
    const titolFets = doc.createElement('h4');
    titolFets.textContent = t('bestiari.fets');
    article.appendChild(titolFets);
    if (!fets.length) {
      const p = doc.createElement('p');
      p.textContent = t('bestiari.sense_fets');
      article.appendChild(p);
      return article;
    }
    const llistaFets = doc.createElement('div');
    llistaFets.className = 'fets-bestiari-fets';
    for (const fet of fets) {
      const bloc = doc.createElement('blockquote');
      bloc.textContent = fet.text ?? '';
      const font = doc.createElement('div');
      font.className = 'fets-bestiari-font';
      if (fet.font?.url) {
        const a = doc.createElement('a');
        a.href = fet.font.url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.textContent = `${t('bestiari.font')}: ${fet.font.titol ?? fet.font.url}`;
        a.title = t('bestiari.obri_font');
        font.appendChild(a);
      } else {
        font.textContent = t('bestiari.verificar');
      }
      if (fet.verificar) {
        const avis = doc.createElement('em');
        avis.textContent = t('bestiari.verificar');
        font.appendChild(avis);
      }
      bloc.appendChild(font);
      llistaFets.appendChild(bloc);
    }
    article.appendChild(llistaFets);
    return article;
  },
};

export default modul;
