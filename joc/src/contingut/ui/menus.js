/**
 * Menús, pausa, opcions, crèdits i ajuda amb pantalles pintades (FETS · L4 + I14).
 * --------------------------------------------------------------------------------
 * Conserva íntegra l'arquitectura d'I1 (`ui.registrarPantalla(nom, fn)` dins de
 * `#fets-pantalla`, textos de `ctx.t()`, opcions persistides i desbloqueig d'àudio
 * en el primer gest) i hi integra les pantalles pintades d'IMG-15 (`pant_titol`,
 * `pant_menu_fons_a`, `pant_menu_fons_b`, `pant_pausa`, `pant_credits`,
 * `pant_carrega_1..3`) amb degradació silenciosa si cap recurs no està disponible
 * o si `#ui` / `#fets-pantalla` no existixen.
 */
import { EV, VERSIO_CONTRACTE } from '../../nucli/contracte.js';
import { botoPantalla } from './hud.js';
import { rutaAmbNivell } from './mapa_porta.js';

/** Valors inicials de presentació (no són xifres d'equilibri). */
const PER_DEFECTE = Object.freeze({
  volumMusica: 0.7,
  volumEfectes: 0.9,
  veu: false,
  qualitat: 'alta',
});

const CLAU_FLAG = 'contingut.opcions';
const QUALITATS = ['alta', 'mitjana', 'baixa', 'retro'];
const CLAU_QUALITAT = Object.freeze({
  alta: 'opcions.qualitat.alta',
  mitjana: 'opcions.qualitat.mitjana',
  baixa: 'opcions.qualitat.baixa',
  // V-01/R7.2: el «Mode retro» és la pixelació i el tramat de 16 bits.
  retro: 'opcions.qualitat.retro',
});
/**
 * Text de reserva del «Mode retro» mentres `dades/textos_va.json` no tinga la
 * clau `opcions.qualitat.retro` (eixe fitxer és del PROFESSOR; IAGUS no el toca).
 * @param {(k: string) => string} t
 * @param {string} clau
 */
function textQualitat(t, clau) {
  const text = t(clau);
  if (text && text !== clau) return text;
  return 'Mode retro (1999)';
}

const EXT_IMG = '.webp';

/** Mapa de fons pintats per pantalla (`joc/recursos/pantalles/`). */
export const FONS_PANTALLA = Object.freeze({
  titol: 'pant_titol',
  logo: 'pant_logo_butoni', // IMG-23 · wordmark pintat; si falta, el <h1> de text
  menuA: 'pant_menu_fons_a',
  menuB: 'pant_menu_fons_b',
  pausa: 'pant_pausa',
  credits: 'pant_credits',
  opcions: 'pant_menu_fons_b',
  ajuda: 'pant_carrega_1',
  carrega: Object.freeze(['pant_carrega_1', 'pant_carrega_2', 'pant_carrega_3']),
});

/**
 * Resol la URL d'un recurs pintat relativa a este mòdul (`joc/recursos/<carpeta>/`).
 * @param {string} carpeta
 * @param {string} nomBase Nom sense extensió o amb extensió.
 * @returns {string}
 */
export function urlRecursUI(carpeta, nomBase) {
  const net = String(nomBase || '').trim();
  if (!net) return '';
  const fitxer = net.endsWith(EXT_IMG) ? net : net + EXT_IMG;
  return new URL(`../../../recursos/${carpeta}/${fitxer}`, import.meta.url).href;
}

/** Fonts reals del bestiari, sense duplicats, per a la pantalla de crèdits. */
function fontsDelBestiari(ctx) {
  const b = ctx.dades?.bestiari ?? {};
  const vistes = new Map();
  const visitar = (entrada) => {
    for (const fet of entrada?.fets ?? []) {
      const url = fet?.font?.url;
      if (url && !vistes.has(url)) vistes.set(url, fet.font.titol ?? url);
    }
  };
  for (const entrada of Object.values(b.criatures ?? {})) visitar(entrada);
  for (const entrada of Object.values(b.llocs ?? {})) visitar(entrada);
  visitar(b.tots_sants);
  return [...vistes.entries()].map(([url, titol]) => ({ url, titol }));
}

const modul = {
  id: 'contingut.ui.menus',
  contracte: VERSIO_CONTRACTE,

  /** @param {object} ctx */
  init(ctx) {
    this.ctx = ctx;
    this.doc = ctx?.doc ?? (typeof document !== 'undefined' ? document : null);
    const teContenidorUI = !this.doc?.getElementById || !!this.doc.getElementById('ui') || !!this.doc.getElementById('fets-pantalla');
    this.arrel = teContenidorUI ? (this.doc?.getElementById?.('fets-pantalla') ?? null) : null;
    this.servei = ctx?.serveis?.obtenir?.('ui') ?? null;
    this.flags = ctx?.estat?.flags ?? {};
    const desats = this.flags[CLAU_FLAG] ?? {};
    this.opcions = Object.assign({}, PER_DEFECTE, desats);
    // T4: en una pantalla tàctil `main.js` ja ha triat baixa abans de construir
    // l'art. No la podem tornar a pujar ací amb el valor d'escriptori del menú.
    // Una opció guardada continua manant, igual que `?qualitat=` o la preferència
    // alta que la persona haja desat des de la barra tàctil.
    const qualitatDesada = Object.prototype.hasOwnProperty.call(desats, 'qualitat');
    if (!qualitatDesada && ctx?.config?.tactil === true && QUALITATS.includes(ctx.config.qualitat)) {
      this.opcions.qualitat = ctx.config.qualitat;
    }
    if (!QUALITATS.includes(this.opcions.qualitat)) this.opcions.qualitat = PER_DEFECTE.qualitat;
    this._tornFonsMenu = 0;
    this._estatImatges = new Map();

    if (!this.arrel || !this.servei) return;
    const registrar = this.servei.registrarPantalla;
    if (typeof registrar !== 'function') return;
    for (const nom of ['menu', 'pausa', 'opcions', 'credits', 'ajuda', 'joc']) {
      registrar(nom, (dades) => this.pintar(nom, dades));
    }
    // base ja havia pintat el menú amb el seu fallback; el repintem amb L4 + I14.
    this.servei.mostrar(this.servei._pantalla ?? 'menu');
    this.aplicarOpcions();
    // R18.2: la música del menú ha de poder sonar des del PRIMER gest, no només
    // des de «Jugar». Els navegadors no deixen crear l'AudioContext fora d'un gest,
    // així que s'espera el primer punter/tecla/toc en qualsevol lloc de la pantalla.
    this._enganxarPrimerGest();
  },

  /**
   * R18.2 · Escolta UNA VEGADA el primer gest de la persona (punter, tecla o toc) i,
   * aprofitant-lo, desbloqueja l'àudio i arranca la música del menú. Si el mòdul de so
   * encara no hi és (`so` és un servei lazy de L5), no passa res: es reintenta en el
   * pròxim gest del botó «Jugar», que ja ho feia.
   */
  _enganxarPrimerGest() {
    const doc = this.doc;
    if (!doc?.addEventListener || this._gestEnganxat) return;
    this._gestEnganxat = true;
    const gestos = ['pointerdown', 'keydown', 'touchstart', 'click'];
    const gest = (esdeveniment) => {
      if (esdeveniment?.type === 'keydown' && esdeveniment.repeat) return;
      try { this.so()?.desbloquejar?.(); } catch { /* sense audio, fora */ }
      this._musicaDelMenu();
      for (const tipus of gestos) doc.removeEventListener?.(tipus, gest, true);
      this._gestEnganxat = false;
    };
    for (const tipus of gestos) doc.addEventListener?.(tipus, gest, true);
  },

  /**
   * R18.2 · Demana la pista `menu` si estem en el menú i l'àudio ja està desbloquejat.
   * No força res si l'AudioContext encara no existix: `musica.js` ja sap reprendre la
   * pista quan el motor d'àudio apareix, i les foses de 0,8 s són seues.
   */
  _musicaDelMenu() {
    const { ctx } = this;
    if (!ctx) return;
    if (this.so()?.temaActiu?.()) return;
    // La pantalla oberta és l'autoritat (no la fase): des de «pausa → eixir» es torna
    // al menú sense que la fase deixe de ser `joc`, i aleshores també ha de sonar.
    const pantalla = this.servei?._pantalla ?? 'menu';
    if (pantalla !== 'menu' && ctx.estat?.nivell?.fase !== 'menu') return;
    // L'AudioContext viu dins del motor del servei `so` (sintetitzador.js), no al motor 3D.
    const audio = this.so()?.motor?.audio ?? null;
    if (!audio) return; // encara no hi ha AudioContext: no cal fer res
    try { audio.resume?.(); } catch { /* res */ }
    ctx.bus?.emit?.(EV.MUSICA, { pista: 'menu' });
  },

  /** El servei 'so' pot no existir encara (L5): sempre de manera lazy. */
  so() {
    return this.ctx?.serveis?.obtenir?.('so') ?? null;
  },

  /** Desa les opcions i les aplica als serveis que ja estiguen disponibles. */
  aplicarOpcions() {
    const { ctx } = this;
    if (!ctx) return;
    if (this.flags) {
      this.flags[CLAU_FLAG] = { ...this.opcions };
      this.flags['opcions.veu'] = !!this.opcions.veu;
    }
    if (ctx.config) ctx.config.qualitat = this.opcions.qualitat;
    // V-01: que el canvi de qualitat (i el «Mode retro») s'aplique a l'acte,
    // sense haver de recarregar. Si el motor encara no hi és, no passa res.
    ctx.serveis?.obtenir?.('motor')?.posarQualitat?.(this.opcions.qualitat);
    const so = this.so();
    so?.volum?.('musica', this.opcions.volumMusica);
    so?.volum?.('efectes', this.opcions.volumEfectes);
  },

  /**
   * Comprova amb un element `<img>` del DOM si la pantalla pintada carrega bé abans
   * d'aplicar-la com a fons, conservant intacte el fons CSS si no hi és.
   */
  aplicarFonsPintat(el, nomPantalla) {
    if (!el?.style || !this.doc?.createElement) return;
    let clauFitxer = FONS_PANTALLA.menuA;
    if (nomPantalla === 'menu') {
      // R12.3: el menú principal va SEMPRE amb `pant_menu_fons_a` (és la làmina
      // on el Butoni i la colla ja hi són). L'alternança A/B feia que dos arrancs
      // seguits no s'assemblaren.
      clauFitxer = FONS_PANTALLA.menuA;
    } else if (nomPantalla === 'pausa') {
      clauFitxer = FONS_PANTALLA.pausa;
    } else if (nomPantalla === 'credits') {
      clauFitxer = FONS_PANTALLA.credits;
    } else if (nomPantalla === 'opcions') {
      clauFitxer = FONS_PANTALLA.opcions;
    } else if (nomPantalla === 'ajuda') {
      const llista = FONS_PANTALLA.carrega;
      clauFitxer = llista[this._tornFonsMenu % llista.length] || FONS_PANTALLA.ajuda;
    }

    const urlFons = urlRecursUI('pantalles', clauFitxer);
    el.dataset.pantallaActiva = nomPantalla;
    el.dataset.fonsCandidat = clauFitxer;

    const pintarEstil = (urlPrincipal, urlSecundaria = '') => {
      if (el.dataset.pantallaActiva !== nomPantalla) return;
      // Primer = damunt. Vinyeta suau sobre l'art; l'art a sota, no tapada.
      const capes = [
        'radial-gradient(ellipse at center, rgba(26, 16, 36, 0.10) 0%, rgba(8, 5, 12, 0.36) 100%)',
      ];
      if (urlPrincipal) capes.push(`url("${urlPrincipal}")`);
      if (urlSecundaria && urlSecundaria !== urlPrincipal) capes.push(`url("${urlSecundaria}")`);
      el.style.backgroundImage = capes.join(', ');
      el.style.backgroundColor = '#0d0812';
      el.style.backgroundSize = 'cover';
      el.style.backgroundPosition = 'center center';
      el.style.backgroundRepeat = 'no-repeat';
      el.dataset.pantallaPintada = clauFitxer;
    };

    // Fons de pantalla = làmina del menú/pausa; el títol va a la targeta, no estirat a tot el fons.
    pintarEstil(urlFons, '');
    const estat = this._estatImatges.get(clauFitxer);
    if (estat === false) {
      this.netejarFonsPintat(el);
      return;
    }
    if (estat === true) return;

    const sonda = this.doc.createElement('img');
    if (typeof sonda.addEventListener === 'function') {
      sonda.addEventListener('load', () => {
        this._estatImatges.set(clauFitxer, true);
      });
      sonda.addEventListener('error', () => {
        this._estatImatges.set(clauFitxer, false);
        if (el.dataset?.fonsCandidat === clauFitxer) this.netejarFonsPintat(el);
      });
    }
    sonda.src = urlFons;
  },

  netejarFonsPintat(el) {
    if (!el?.style) return;
    el.style.backgroundImage = '';
    el.style.backgroundSize = '';
    el.style.backgroundPosition = '';
    el.style.backgroundRepeat = '';
    if (el.dataset) {
      delete el.dataset.pantallaPintada;
      delete el.dataset.fonsCandidat;
      delete el.dataset.pantallaActiva;
    }
  },

  /** Inserix la làmina pintada `pant_titol` al capçal del menú principal si carrega. */
  afegirIlustracioTitol(cos) {
    if (!this.doc?.createElement) return;
    const marcImg = this.doc.createElement('div');
    marcImg.className = 'fets-menu-ilustracio';
    marcImg.setAttribute('aria-hidden', 'true');
    if (marcImg.style) {
      marcImg.style.maxWidth = '26rem';
      marcImg.style.margin = '0 auto 0.65rem';
      marcImg.style.borderRadius = '4px';
      marcImg.style.overflow = 'hidden';
      marcImg.style.border = '1px solid #9b5fc088';
      marcImg.style.boxShadow = '0 0.35rem 1.1rem rgba(0, 0, 0, 0.55)';
      marcImg.style.display = this._estatImatges.get(FONS_PANTALLA.titol) === false ? 'none' : 'block';
    }
    const img = this.doc.createElement('img');
    img.alt = '';
    img.decoding = 'async';
    if (img.style) {
      img.style.display = 'block';
      img.style.width = '100%';
      img.style.height = 'auto';
      img.style.maxHeight = '9.5rem';
      img.style.objectFit = 'cover';
    }
    if (typeof img.addEventListener === 'function') {
      img.addEventListener('load', () => {
        this._estatImatges.set(FONS_PANTALLA.titol, true);
        if (marcImg.style) marcImg.style.display = 'block';
      });
      img.addEventListener('error', () => {
        this._estatImatges.set(FONS_PANTALLA.titol, false);
        if (marcImg.style) marcImg.style.display = 'none';
      });
    }
    img.src = urlRecursUI('pantalles', FONS_PANTALLA.titol);
    marcImg.appendChild(img);
    cos.appendChild(marcImg);
  },

  /**
   * IMG-23 · logotip pintat al capçal. Si el PNG no hi és (zip de codi sol),
   * el `<h1>` de text es queda visible: cap forat.
   */
  afegirLogotip(cos) {
    if (!this.doc?.createElement) return;
    const img = this.doc.createElement('img');
    img.className = 'fets-menu-logo';
    img.alt = '';
    img.decoding = 'async';
    img.setAttribute('aria-hidden', 'true');
    if (img.style) {
      img.style.display = this._estatImatges.get(FONS_PANTALLA.logo) === false ? 'none' : 'block';
    }
    if (typeof img.addEventListener === 'function') {
      img.addEventListener('load', () => {
        this._estatImatges.set(FONS_PANTALLA.logo, true);
        if (img.style) img.style.display = 'block';
        cos.querySelector?.('h1')?.classList.add('fets-nomes-lectors');
      });
      img.addEventListener('error', () => {
        this._estatImatges.set(FONS_PANTALLA.logo, false);
        if (img.style) img.style.display = 'none';
        cos.querySelector?.('h1')?.classList.remove('fets-nomes-lectors');
      });
    }
    img.src = urlRecursUI('pantalles', FONS_PANTALLA.logo);
    cos.appendChild(img);
  },

  /** Obri la pantalla que toca i, si cal, mostra o amaga l'overlay. */
  pintar(nom, dades = {}) {
    const el = this.arrel;
    if (!el || !this.doc) return;
    this.doc.getElementById?.('ui')?.classList.toggle('fets-menu-obert', nom !== 'joc');
    if (nom === 'joc') {
      // La classe del menú força `display:block`; cal llevar-la abans de tornar
      // al joc o una làmina buida intercepta tots els clics de la partida.
      el.classList.remove('oberta', 'fets-pantalla-menu');
      /* IAGUS 01/11 · PORTER DE PANTALLES · DEFECTE: ací es clavava `display: none` EN
         LÍNIA. Les pantalles que pinta un ALTRE mòdul (el final de `ui/final.js` i el
         bestiari de `ui/bestiari.js`) afigen la classe `.oberta` i prou: l'estil en línia
         guanyava i eixes pantalles es quedaven invisibles (rect 0×0) amb el text i els
         botons al DOM. Ací es LLEVA l'estil en línia i mana el CSS
         (`#ui .fets-pantalla { display:none }` → `.oberta { display:grid }`). */
      if (el.style) el.style.display = '';
      this.netejarFonsPintat(el);
      el.replaceChildren();
      return;
    }
    el.classList.add('oberta');
    if (el.style) {
      el.style.display = 'grid';
      el.style.position = 'absolute';
      el.style.inset = '0';
      el.style.zIndex = '80';
      el.style.placeItems = 'center';
      el.style.backgroundColor = '#0d0812';
    }
    // OC-07: el menú no va centrat en grid (és una làmina a pantalla completa),
    // però el BESTIARI el pinta un altre mòdul i ha de recuperar el grid net.
    if (el.style) {
      el.style.display = nom === 'menu' ? 'block' : 'grid';
      el.style.placeItems = nom === 'menu' ? 'normal' : 'center';
      if (nom === 'bestiari') { el.style.display = ''; el.style.placeItems = ''; }
    }
    this.aplicarFonsPintat(el, nom);
    // R18.2: tornar al menú (des de pausa, crèdits o el final) ha de recuperar la
    // seua música; si l'àudio encara no s'ha desbloquejat, no fa res.
    if (nom === 'menu') this._musicaDelMenu();
    const t = (clau, p) => this.ctx.t(clau, p);

    // R12.3 · El menú va a PANTALLA COMPLETA: la làmina es veu sencera i el
    // text es recolza en un vel lateral, no en una caixa marró al mig. La resta
    // de pantalles (pausa, opcions, crèdits, ajuda) seguixen amb targeta, però
    // més transparent, perquè també es vega l'art de davall.
    if (nom === 'menu') {
      el.classList.add('fets-pantalla-menu');
      const plena = this.doc.createElement('div');
      plena.className = 'fets-menu-plena';
      const vel = this.doc.createElement('div');
      vel.className = 'fets-menu-vel';
      vel.setAttribute('aria-hidden', 'true');
      plena.appendChild(vel);
      // Dos blocs: capçal (dalt) i accions (baix); el mig queda per a l'art.
      const cap = this.doc.createElement('div');
      cap.className = 'fets-menu-col fets-menu-capcal';
      const ac = this.doc.createElement('div');
      ac.className = 'fets-menu-col fets-menu-accions';
      plena.appendChild(cap);
      plena.appendChild(ac);
      this._blocsMenu = { cap, ac };
      el.replaceChildren(plena);
      this.pintarMenu({ cap: cap, ac }, t);
      return;
    }
    el.classList.remove('fets-pantalla-menu');

    const targeta = this.doc.createElement('div');
    targeta.className = 'fets-targeta fets-marc';
    if (targeta.style) {
      targeta.style.backgroundColor = 'rgba(26, 16, 36, 0.46)';
    }
    const sanefa = this.doc.createElement('div');
    sanefa.className = 'fets-sanefa';
    if (sanefa.style) {
      sanefa.style.backgroundImage = `url("${urlRecursUI('ui', 'ui_sanefa')}")`;
      sanefa.style.backgroundRepeat = 'repeat-x';
      sanefa.style.backgroundSize = 'auto 100%';
    }
    targeta.appendChild(sanefa);
    const cos = this.doc.createElement('div');
    cos.className = 'fets-targeta-cos';
    targeta.appendChild(cos);
    el.replaceChildren(targeta);

    if (nom === 'menu') this.pintarMenu(cos, t);
    else if (nom === 'pausa') this.pintarPausa(cos, t);
    else if (nom === 'opcions') this.pintarOpcions(cos, t);
    else if (nom === 'credits') this.pintarCredits(cos, t);
    else if (nom === 'ajuda') this.pintarAjuda(cos, t, dades);
  },

  /** Elements bàsics de la targeta. */
  titol(cos, h1, h2 = '') {
    const a = this.doc.createElement('h1');
    a.textContent = h1;
    cos.appendChild(a);
    if (h2) {
      const b = this.doc.createElement('h2');
      b.textContent = h2;
      cos.appendChild(b);
    }
  },
  boto(cos, clau, accio, secundari = false) {
    const b = this.doc.createElement('button');
    b.type = 'button';
    if (secundari) b.className = 'secundari';
    b.textContent = this.ctx.t(clau);
    b.addEventListener('click', accio);
    cos.appendChild(b);
    return b;
  },
  linia(cos, clau) {
    const p = this.doc.createElement('p');
    p.textContent = this.ctx.t(clau);
    cos.appendChild(p);
    return p;
  },
  grup(cos, classe = 'fets-menu-botons') {
    const g = this.doc.createElement('div');
    g.className = classe;
    cos.appendChild(g);
    return g;
  },

  pintarMenu(blocs, t) {
    // Compatibilitat: si arriba un element sol, es tracta com el bloc de dalt.
    const cap = blocs?.cap ?? blocs;
    const ac = blocs?.ac ?? blocs;
    this._pintarMenuBlocs(cap, ac, t);
  },

  _pintarMenuBlocs(cap, ac, t) {
    // El fons a pantalla completa ja duu la il·lustració gran; afegir-hi
    // `pant_titol` retallada duplicava el Butoni dos voltes en la mateixa vista.
    if (this._ambIlustracio !== true) this.afegirIlustracioTitol(cap);
    this.afegirLogotip(cap);
    this.titol(cap, t('joc.titol'), t('joc.subtitol'));
    if (this._estatImatges.get(FONS_PANTALLA.logo) === true) {
      cap.querySelector?.('h1')?.classList.add('fets-nomes-lectors');
    }
    // OC-07: classe pròpia per a donar cos i contrast al subtítol del menú.
    const pobleSeguent = this._pobleHistoriaSeguent();
    const cerca = typeof location !== 'undefined' ? (location.search || '') : '';
    const esEntradaDefecte = typeof location !== 'undefined' && !new URLSearchParams(cerca).has('nivell');
    const subtitol = this.linia(cap, 'nivell1.nom');
    subtitol.classList?.add('fets-menu-subtitul');
    if (pobleSeguent && esEntradaDefecte) {
      const progres = this.ctx.serveis?.obtenir?.('joc.campanya')?.progres?.()
        ?? this.ctx.dades?.progresCampanya
        ?? {};
      const teAvanc = Array.isArray(progres?.guanyats) && progres.guanyats.length > 0;
      subtitol.textContent = `${teAvanc ? 'Continua la història' : 'Mode història'} · ${pobleSeguent.nom ?? pobleSeguent.id}`;
    }
    const g = this.grup(ac);
    this.boto(g, 'menu.jugar', () => {
      // PRIMER gest de l'usuari: ací es pot crear l'AudioContext (F.6).
      this.so()?.desbloquejar?.();
      const obrirHistoria = esEntradaDefecte
        && pobleSeguent?.id
        && typeof window !== 'undefined'
        && typeof window.location?.assign === 'function';
      let jaNavegat = false;
      const anarAHistoria = () => {
        if (jaNavegat) return;
        jaNavegat = true;
        this._mostrarCortinaCarrega(`Obrint ${pobleSeguent.nom || 'el poble'}…`);
        window.location.assign(rutaAmbNivell(pobleSeguent.id));
      };
      // V-13 · la primera vegada, la introducció (vinyetes + «Que ve el Butoni!»).
      // En mode història defecte, quan acaba o es salta entra al poble que toca.
      const intro = this.ctx.serveis?.obtenir?.('motor')?.intro?.();
      let vista = false;
      try { vista = localStorage.getItem('butoni.intro.vista') === '1'; } catch { /* sense storage */ }
      if (intro?.reproduir && !vista && !intro.estadistiques?.()?.acabat) {
        try { localStorage.setItem('butoni.intro.vista', '1'); } catch { /* sense storage */ }
        this.servei.tancar?.();
        if (obrirHistoria && typeof this.ctx?.bus?.on === 'function') {
          const desub = this.ctx.bus.on(EV.INTRO_ACABADA, () => {
            try { desub?.(); } catch { /* res */ }
            anarAHistoria();
          });
        }
        Promise.resolve(intro.reproduir({ delegarInici: !!obrirHistoria }))
          .then((ok) => {
            if (!ok) {
              if (obrirHistoria) anarAHistoria();
              else this._iniciarAmbCarrega('Preparant el cau…');
            }
          })
          .catch(() => {
            if (obrirHistoria) anarAHistoria();
            else this._iniciarAmbCarrega('Preparant el cau…');
          });
        return;
      }
      if (obrirHistoria) {
        anarAHistoria();
        return;
      }
      this._iniciarAmbCarrega('Preparant el cau…');
    });
    botoPantalla(this.doc, g);
    if (Array.isArray(this.ctx?.dades?.campanya?.nivells)) {
      this.boto(g, 'mapa.entrar', () => this.servei.mostrar('mapa', {
        pobles: this.ctx.dades.campanya.nivells,
        progres: this.ctx.serveis.obtenir('joc.campanya')?.progres?.() ?? this.ctx.dades.progresCampanya,
      }));
      if (esEntradaDefecte) {
        const bMicalet = this.doc.createElement('button');
        bMicalet.type = 'button';
        bMicalet.id = 'fets-menu-micalet';
        bMicalet.className = 'secundari';
        bMicalet.textContent = 'Cau del Micalet (lliure)';
        bMicalet.addEventListener('click', () => {
          this.so()?.desbloquejar?.();
          this._iniciarAmbCarrega('Preparant el Cau del Micalet…');
        });
        g.appendChild(bMicalet);
      }
    }
    this.boto(g, 'menu.bestiari', () => this.servei.mostrar('bestiari'));
    this._afegirBotoTemaButoni(g, t);
    this.boto(g, 'menu.opcions', () => this.servei.mostrar('opcions'), true);
    this.boto(g, 'menu.credits', () => this.servei.mostrar('credits'), true);
    this.boto(g, 'menu.ajuda', () => this.servei.mostrar('ajuda'), true);
    this._afegirBotoInstallar(g);
    this.linia(ac, 'ajuda.tecles');
  },

  /** Mostra una cortina de càrrega per damunt de la intro i els menús. */
  _mostrarCortinaCarrega(missatge = 'Preparant el cau…') {
    if (!this.doc?.body) return null;
    const existent = this.doc.getElementById?.('carregant');
    if (existent) {
      const sub = existent.querySelector?.('#carregant-text,.carregant-sub');
      if (sub) sub.textContent = missatge;
      if (existent.style) existent.style.zIndex = '10000';
      return existent;
    }
    const tel = this.doc.createElement('div');
    tel.id = 'carregant';
    if (tel.style) tel.style.zIndex = '10000';
    const caixa = this.doc.createElement('div');
    caixa.className = 'carregant-caixa';
    const anell = this.doc.createElement('div');
    anell.className = 'carregant-escut';
    const rot = this.doc.createElement('div');
    rot.className = 'carregant-anell';
    rot.setAttribute('aria-hidden', 'true');
    anell.appendChild(rot);
    const ic = this.doc.createElement('img');
    ic.src = './recursos/icones/pwa_icona_192.png';
    ic.alt = '';
    ic.className = 'carregant-icona';
    ic.width = 84;
    ic.height = 84;
    anell.appendChild(ic);
    const titol = this.doc.createElement('p');
    titol.className = 'carregant-sub';
    titol.id = 'carregant-text';
    titol.textContent = missatge;
    caixa.append(anell, titol);
    tel.appendChild(caixa);
    this.doc.body.appendChild(tel);
    return tel;
  },

  /** Inicia la partida sota la cortina de càrrega i preescalfa la GPU abans d'alçar-la. */
  _iniciarAmbCarrega(missatge = 'Preparant el cau…') {
    const cortina = this._mostrarCortinaCarrega(missatge);
    this.ctx.iniciarPartida();
    if (!cortina) return;
    const tancar = () => {
      cortina.classList?.add?.('eixint');
      setTimeout(() => cortina.remove?.(), 220);
    };
    const preescalfar = this.ctx?.serveis?.obtenir?.('motor')?.preescalfarPartida;
    if (typeof preescalfar === 'function') {
      Promise.resolve(preescalfar()).then(tancar, tancar);
    } else {
      setTimeout(tancar, 80);
    }
  },

  /** Torna el primer poble pendent del Mode Història (o el primer de la campanya). */
  _afegirBotoTemaButoni(contenidor, t) {
    const etiqueta = (clau, reserva) => {
      const val = t(clau);
      return !val || val === clau ? reserva : val;
    };
    const txtPlay = etiqueta('menu.tema_butoni', '🎵 Escoltar el tema del Butoni');
    const txtStop = etiqueta('menu.tema_butoni.aturar', '⏹ Aturar el tema del Butoni');
    const bTema = this.doc.createElement('button');
    bTema.type = 'button';
    bTema.id = 'fets-menu-tema';
    bTema.className = 'secundari';
    const actiuInicial = !!this.so()?.temaActiu?.();
    bTema.textContent = actiuInicial ? txtStop : txtPlay;
    if (actiuInicial) bTema.classList?.add?.('actiu');
    bTema.addEventListener('click', () => {
      const s = this.so();
      if (s?.temaActiu?.()) {
        s.aturarTema?.();
        bTema.textContent = txtPlay;
        bTema.classList?.remove?.('actiu');
        return;
      }
      bTema.textContent = txtStop;
      bTema.classList?.add?.('actiu');
      s?.reproduirTemaSencer?.(() => {
        const node = this.doc?.getElementById?.('fets-menu-tema') ?? bTema;
        node.textContent = txtPlay;
        node.classList?.remove?.('actiu');
      });
    });
    contenidor.appendChild(bTema);
    return bTema;
  },

  _pobleHistoriaSeguent() {
    const nivells = this.ctx?.dades?.campanya?.nivells;
    if (!Array.isArray(nivells) || !nivells.length) return null;
    const progres = this.ctx.serveis?.obtenir?.('joc.campanya')?.progres?.()
      ?? this.ctx.dades?.progresCampanya
      ?? {};
    const guanyats = new Set(Array.isArray(progres?.guanyats) ? progres.guanyats : []);
    return nivells.find((n) => n?.id && !guanyats.has(n.id)) ?? nivells[0] ?? null;
  },

  /** Botó discret d'instal·lació PWA: només apareix quan el navegador ofereix instal·lar. */
  _afegirBotoInstallar(contenidor) {
    const win = typeof window !== 'undefined' ? window : null;
    const bInstall = this.doc.createElement('button');
    bInstall.type = 'button';
    bInstall.id = 'fets-menu-installar';
    bInstall.className = 'secundari';
    bInstall.textContent = 'Instal·la l’app';
    bInstall.hidden = !win?.__butoniInstallPrompt;
    bInstall.addEventListener('click', async () => {
      const peticio = win?.__butoniInstallPrompt;
      if (!peticio?.prompt) { bInstall.hidden = true; return; }
      try {
        await peticio.prompt();
        await peticio.userChoice;
      } catch { /* cancel·lada o no suportada */ }
      if (win) win.__butoniInstallPrompt = null;
      bInstall.hidden = true;
    });
    contenidor.appendChild(bInstall);

    if (win?.addEventListener && !this._installOient) {
      this._installOient = true;
      win.addEventListener('butoni:install-disponible', () => {
        const node = this.doc?.getElementById?.('fets-menu-installar');
        if (node) node.hidden = false;
      });
      win.addEventListener('butoni:install-completada', () => {
        const node = this.doc?.getElementById?.('fets-menu-installar');
        if (node) node.hidden = true;
      });
    }
  },

  pintarPausa(cos, t) {
    this.titol(cos, t('menu.pausa'), t('menu.pausa.titol'));
    this.linia(cos, 'menu.pausa.text');
    const g = this.grup(cos);
    this.boto(g, 'menu.continuar', () => this.ctx.pausar(false));
    botoPantalla(this.doc, g);
    this.boto(g, 'menu.bestiari', () => this.servei.mostrar('bestiari'), true);
    this.boto(g, 'menu.opcions', () => this.servei.mostrar('opcions'), true);
    this.boto(g, 'menu.credits', () => this.servei.mostrar('credits'), true);
    this.boto(g, 'menu.eixir', () => this.servei.mostrar('menu'), true);
  },

  pintarAjuda(cos, t) {
    this.titol(cos, t('ajuda.titol'));
    this.linia(cos, 'ajuda.text');
    this.linia(cos, 'ajuda.tecles');
    const graella = this.doc.createElement('div');
    graella.className = 'fets-ajuda-graella';
    const afegirBloc = (titolTxt, punts) => {
      const bloc = this.doc.createElement('section');
      bloc.className = 'fets-ajuda-bloc';
      const h3 = this.doc.createElement('h3');
      h3.textContent = titolTxt;
      bloc.appendChild(h3);
      const ul = this.doc.createElement('ul');
      for (const txt of punts) {
        const li = this.doc.createElement('li');
        li.textContent = txt;
        ul.appendChild(li);
      }
      bloc.appendChild(ul);
      graella.appendChild(bloc);
    };
    afegirBloc('Ratolí i teclat', [
      'Clic esquerre / arrossegar: marca parets per a cavar o construïx sales en bloc.',
      'Clic dret sobre un monstre: espardenyada (si no portes ningú a la Mà).',
      'WASD / fletxes o botó del mig: mou la càmera · Q/E o roda: gira i aproxima.',
      'H: torna a la Perola · G: mira la porta dels invasors · F: pantalla completa.',
    ]);
    afegirBloc('Mòbil i tauleta', [
      'Un dit sobre terra mou la càmera; sobre una paret la marca per a cavar.',
      'Dos dits: pessiga per a apropar/allunyar i gira el mapa.',
      'Mantenir el dit sobre un monstre l’agafa amb la Mà; doble toc dona espardenyada.',
      'Barra inferior: obri Sales, Mapa, Guia i Eines (també pantalla completa).',
    ]);
    afegirBloc('Vida i descans dels monstres', [
      'Deixa qualsevol monstre amb la Mà damunt del Cau perquè s’hi quede dormint i recupere la vida.',
      'Quan tenen son també van sols al seu llit del Cau a dormir i curar-se.',
      'L’encanteri Herbes de la Iaia els cura a l’instant en combat.',
    ]);
    cos.appendChild(graella);
    const g = this.grup(cos);
    this.boto(g, 'ajuda.tornar', () => this.servei.tancar());
    this.boto(g, 'menu.tornar', () => this.servei.tancar(), true);
  },

  pintarCredits(cos, t) {
    this.titol(cos, t('credits.titol'), t('credits.subtitol'));
    this.linia(cos, 'credits.equip');
    this.linia(cos, 'credits.agents');
    this.linia(cos, 'credits.coordinacio');
    this.linia(cos, 'credits.impuls');
    this.linia(cos, 'credits.musica');
    // OC-03: quan l'autor enganxe l'URL de YouTube a credits.musica_enllac,
    // el crèdit es torna clicable sense tocar cap més codi.
    const urlMusica = String(t('credits.musica_enllac') ?? '').trim();
    if (/^https:\/\//.test(urlMusica)) {
      const enllac = this.doc.createElement('a');
      enllac.href = urlMusica;
      enllac.target = '_blank';
      enllac.rel = 'noopener noreferrer';
      enllac.textContent = 'IAgus Formació — https://www.youtube.com/@iagusformacio';
      enllac.title = t('credits.musica');
      cos.appendChild(enllac);
    }
    if (this.ctx.t?.te?.('credits.contacte')) {
      this.linia(cos, 'credits.contacte');
    }
    this.linia(cos, 'credits.il·lustracions');
    this.linia(cos, 'credits.fonts');
    this.linia(cos, 'credits.fonts.text');
    this.linia(cos, 'credits.avis');
    this.linia(cos, 'credits.agraiments');

    const fonts = fontsDelBestiari(this.ctx);
    if (fonts.length) {
      const titol = this.doc.createElement('h3');
      titol.textContent = t('bestiari.fonts');
      cos.appendChild(titol);
      const llista = this.doc.createElement('div');
      llista.className = 'fets-fonts';
      for (const font of fonts) {
        const a = this.doc.createElement('a');
        a.href = font.url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.textContent = font.titol;
        a.title = `${t('bestiari.obri_font')}: ${font.titol}`;
        llista.appendChild(a);
      }
      cos.appendChild(llista);
    }
    const g = this.grup(cos);
    this.boto(g, 'credits.tornar', () => this.servei.tancar());
    this.boto(g, 'credits.tancar', () => this.servei.tancar(), true);
  },

  /** Controls de so, veu i qualitat. Els valors es canvien en el mateix gest. */
  pintarOpcions(cos, t) {
    this.titol(cos, t('opcions.titol'));
    const form = this.doc.createElement('div');
    form.className = 'fets-opcions';
    cos.appendChild(form);

    const controlVolum = (clau, propietat) => {
      const fila = this.doc.createElement('label');
      fila.className = 'fets-opcio-fila';
      const nom = this.doc.createElement('span');
      nom.textContent = t(clau);
      fila.appendChild(nom);
      const rang = this.doc.createElement('input');
      rang.type = 'range';
      rang.min = '0';
      rang.max = '1';
      rang.step = '0.05';
      rang.value = String(this.opcions[propietat]);
      rang.setAttribute('aria-label', t(clau));
      const valor = this.doc.createElement('span');
      valor.textContent = String(this.opcions[propietat]);
      rang.addEventListener('input', () => {
        this.opcions[propietat] = Number(rang.value);
        valor.textContent = rang.value;
        this.aplicarOpcions();
      });
      fila.appendChild(rang);
      fila.appendChild(valor);
      form.appendChild(fila);
    };
    controlVolum('opcions.volum_musica', 'volumMusica');
    controlVolum('opcions.volum_efectes', 'volumEfectes');

    const filaVeu = this.doc.createElement('label');
    filaVeu.className = 'fets-opcio-fila';
    const nomVeu = this.doc.createElement('span');
    nomVeu.textContent = t('opcions.veu_iaia');
    filaVeu.appendChild(nomVeu);
    const casella = this.doc.createElement('input');
    casella.type = 'checkbox';
    casella.checked = !!this.opcions.veu;
    casella.setAttribute('aria-label', t('opcions.veu_iaia'));
    const estatVeu = this.doc.createElement('span');
    estatVeu.textContent = t(casella.checked ? 'opcions.veu.activa' : 'opcions.veu.inactiva');
    casella.addEventListener('change', () => {
      this.opcions.veu = !!casella.checked;
      estatVeu.textContent = t(this.opcions.veu ? 'opcions.veu.activa' : 'opcions.veu.inactiva');
      this.aplicarOpcions();
    });
    filaVeu.appendChild(casella);
    filaVeu.appendChild(estatVeu);
    form.appendChild(filaVeu);
    if (typeof window === 'undefined' || !window.speechSynthesis) {
      const avis = this.doc.createElement('p');
      avis.className = 'fets-opcio-avis';
      avis.textContent = t('opcions.veu.no_disponible');
      form.appendChild(avis);
    }

    const filaQualitat = this.doc.createElement('label');
    filaQualitat.className = 'fets-opcio-fila';
    const nomQualitat = this.doc.createElement('span');
    nomQualitat.textContent = t('opcions.qualitat');
    filaQualitat.appendChild(nomQualitat);
    const tria = this.doc.createElement('select');
    tria.setAttribute('aria-label', t('opcions.qualitat'));
    for (const q of QUALITATS) {
      const opcio = this.doc.createElement('option');
      opcio.value = q;
      opcio.textContent = textQualitat(t, CLAU_QUALITAT[q]);
      opcio.selected = this.opcions.qualitat === q;
      tria.appendChild(opcio);
    }
    tria.addEventListener('change', () => {
      this.opcions.qualitat = tria.value;
      this.aplicarOpcions();
    });
    filaQualitat.appendChild(tria);
    form.appendChild(filaQualitat);

    const g = this.grup(cos);
    botoPantalla(this.doc, g);
    this.boto(g, 'opcions.desar', () => {
      this.aplicarOpcions();
      this.servei.tancar();
    });
    this.boto(g, 'opcions.restablir', () => {
      Object.assign(this.opcions, PER_DEFECTE);
      this.aplicarOpcions();
      this.servei.mostrar('opcions');
    }, true);
    this.boto(g, 'opcions.tancar', () => this.servei.tancar(), true);
  },
};

export default modul;
