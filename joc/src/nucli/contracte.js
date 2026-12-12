/**
 * QUE VE EL BUTONI! — CONTRACTE TÈCNIC EXECUTABLE
 * ------------------------------------------------
 * Font única de veritat per a constants, identificadors i noms d'esdeveniments.
 * Cap agent pot canviar aquest fitxer pel seu compte: es proposa un canvi al
 * PROFESSOR amb una «PROPOSTA DE CANVI DE CONTRACTE».
 *
 * Propietari: PROFESSOR.
 */

export const VERSIO_CONTRACTE = '1.1.0';

/* ─────────────────────────── MÓN I TEMPS ─────────────────────────── */

/** Mida d'una casella en unitats del món. 1 unitat = 1 casella = alçada d'un mur. */
export const CASELLA = 1;
/** Alçada dels murs. */
export const ALT_MUR = 1;
/** Alçada a què flota la Mà de la Iaia sobre el sòl. */
export const ALT_MA = 1.6;
/** Freqüència de la simulació (tick fix). */
export const TICK_HZ = 20;
export const DT_FIX = 1 / TICK_HZ;
/** Segons reals (a velocitat ×1) que dura un minut de joc. 1 hora = 5 minuts reals. */
export const SEGONS_PER_MINUT_JOC = 5;
/** Hora d'inici i hora límit de la nit. */
export const HORA_INICI = 20;
export const HORA_MITJANIT = 24;

/* ─────────────────────────── TERRENY ─────────────────────────── */

/** Tipus de terreny d'una casella (es guarden en un Uint8Array). */
export const TERRENY = Object.freeze({
  ROCA: 0,          // impenetrable
  TERRA: 1,         // es pot cavar
  VETA: 2,          // veta de caramel (finita)
  TORRO: 3,         // pedrera de torró (infinita)
  SOL: 4,           // sòl excavat (caminable)
  MUR_FORT: 5,      // mur fortificat (només el Llauro el trenca)
  AIGUA: 6,         // séquia (caminable a mitja velocitat)
  RUINA: 7,         // columna romana (sòlida, decorativa)
  PORTA_HEROIS: 8,  // per on entren les onades (caminable)
});
export const NOM_TERRENY = Object.freeze(Object.fromEntries(Object.entries(TERRENY).map(([k, v]) => [v, k])));

/** Terrenys sòlids (no es poden trepitjar). */
export const TERRENYS_SOLIDS = Object.freeze([TERRENY.ROCA, TERRENY.TERRA, TERRENY.VETA, TERRENY.TORRO, TERRENY.MUR_FORT, TERRENY.RUINA]);
/** Terrenys que els Butonis poden cavar. */
export const TERRENYS_CAVABLES = Object.freeze([TERRENY.TERRA, TERRENY.VETA, TERRENY.TORRO]);

/* ─────────────────────────── BÀNDOLS ─────────────────────────── */

export const BANDOL = Object.freeze({ NEUTRAL: 0, MONSTRES: 1, HEROIS: 2 });
export const COLOR_BANDOL = Object.freeze({ 0: 0x6e6a74, 1: 0x7b3fa0, 2: 0xff8a1f });

/* ─────────────────────────── SALES ─────────────────────────── */

export const SALA = Object.freeze({
  PEROLA: 'perola',
  POU: 'pou',
  CAU: 'cau',
  FORN: 'forn',
  SAC: 'sac',
  TRINQUET: 'trinquet',
  RONDALLES: 'rondalles',
  TALLER: 'taller',
  RACO: 'raco',
  BAR: 'bar',
});

/** Sales que el jugador pot construir des del panell (la Perola i el Pou ja vénen amb el mapa). */
export const SALES_CONSTRUIBLES = Object.freeze([SALA.CAU, SALA.FORN, SALA.SAC, SALA.TRINQUET, SALA.RONDALLES, SALA.TALLER, SALA.RACO, SALA.BAR]);

/** Color de cada sala (minimapa, UI i tint del sòl). */
export const COLOR_SALA = Object.freeze({
  perola: 0x7b3fa0, pou: 0x2f8f6f, cau: 0x6b4f2a, forn: 0xc9772b, sac: 0xd4b13a,
  trinquet: 0x3f7f4f, rondalles: 0x3b4f8f, taller: 0x8f3b3b, raco: 0x555560, bar: 0x8f5f3b,
});

/**
 * Mobles de cada sala i on es col·loquen (els pinta el MOTOR demanant el model a l'ART).
 *  - 'totes':     a cada casella de la sala
 *  - 'interiors': a les caselles amb els 8 veïns de la mateixa sala (cal una sala de 3×3 o més)
 *  - 'centre':    una sola peça al centre geomètric de la sala (Perola i Pou: 3×3)
 */
export const MOBLES_SALA = Object.freeze({
  perola:    { moble: 'perola',         on: 'centre' },
  pou:       { moble: 'pou',            on: 'centre' },
  cau:       { moble: 'jac_palla',      on: 'totes' },
  forn:      { moble: 'forn_bunyols',   on: 'interiors' },
  sac:       { moble: 'sac_jute',       on: 'totes' },
  trinquet:  { moble: 'paret_trinquet', on: 'interiors' },
  rondalles: { moble: 'prestatgeria',   on: 'interiors' },
  taller:    { moble: 'banc_taller',    on: 'interiors' },
  raco:      { moble: 'cadira_raco',    on: 'totes' },
  bar:       { moble: 'barra_bar',      on: 'interiors' },
});

/** Tots els mobles estàtics que l'ART ha de saber fer amb crearMoble(nom). */
export const MOBLE = Object.freeze([
  'perola', 'pou', 'jac_palla', 'forn_bunyols', 'sac_jute', 'paret_trinquet', 'prestatgeria',
  'banc_taller', 'cadira_raco', 'barra_bar', 'torxa', 'columna_romana', 'micalet',
]);

/* ─────────────────────────── ENTITATS ─────────────────────────── */

export const CATEGORIA = Object.freeze({
  MONSTRE: 'monstre',
  HEROI: 'heroi',
  ITEM: 'item',
  TRAMPA: 'trampa',
  PORTA: 'porta',
  PROJECTIL: 'projectil',
  DECORAT: 'decorat',
});

export const MONSTRE = Object.freeze({
  BUTONI: 'butoni',
  BUBOTA: 'bubota',
  QUARANTAMAULA: 'quarantamaula',
  HOME_DEL_SAC: 'home_del_sac',
  BRUIXA: 'bruixa',
  DIMONI: 'dimoni_xicotet',
  MORO_MUSSA: 'moro_mussa',
  HOME_DELS_NASSOS: 'home_dels_nassos',
  DRAC: 'drac_patriarca',
});

export const HEROI = Object.freeze({
  FANTASMA: 'xiquet_fantasma',
  CARABASSA: 'xiquet_carabassa',
  BRUIXETA: 'xiqueta_bruixeta',
  MONITORA: 'monitora_esplai',
  LLAURO: 'llauro_tractor',
  GUIRI: 'guiri_paella',
  PRESIDENT: 'president_falla',
  FALLERA: 'fallera_embutida',
});

export const ITEM = Object.freeze({
  CARAMELS: 'pila_caramels',   // pila de caramels a terra (dades.quantitat)
  BUNYOL: 'bunyol',            // menjar que produïx el Forn
  PLANOL: 'planol',            // caixa amb una trampa/porta fabricada que un Butoni ha d'instal·lar
  PAELLA: 'paella_bruta',      // el Guiri ha empastifat el Forn (extra)
});

export const TRAMPA = Object.freeze({ MASCLET: 'masclet', TRACA: 'traca', SOCARRAT: 'socarrat', PONENTA: 'ponenta' });
export const PORTA = Object.freeze({ FUSTA: 'porta_fusta', REIXA: 'reixa_ferro' });

export const PROJECTIL = Object.freeze({
  CUDOL: 'projectil_cudol',         // Quarantamaula
  MAL_ULL: 'projectil_mal_ull',     // Bruixa
  CARAMEL: 'projectil_caramel',     // tiragoma de la Bruixeta
  PETARD: 'projectil_petard',       // Dimoni i President
});

export const DECORAT = Object.freeze({
  PORTA_APOSTOLS: 'porta_apostols', // a la casella PORTA_HEROIS
  DRAC_PENJAT: 'drac_penjat',       // el caiman abans de despertar
  // B14 · addició compatible proposada a PROFE2: ajudant i tron, sense vida ni dany.
  PAPA_LUNA: 'papa_luna',
  TRON_PAPA: 'tron_papa',
});

/** Categoria de cada tipus d'entitat (la fa servir Entitats.crear). */
export const CATEGORIA_DE_TIPUS = Object.freeze({
  ...Object.fromEntries(Object.values(MONSTRE).map((t) => [t, CATEGORIA.MONSTRE])),
  ...Object.fromEntries(Object.values(HEROI).map((t) => [t, CATEGORIA.HEROI])),
  ...Object.fromEntries(Object.values(ITEM).map((t) => [t, CATEGORIA.ITEM])),
  ...Object.fromEntries(Object.values(TRAMPA).map((t) => [t, CATEGORIA.TRAMPA])),
  ...Object.fromEntries(Object.values(PORTA).map((t) => [t, CATEGORIA.PORTA])),
  ...Object.fromEntries(Object.values(PROJECTIL).map((t) => [t, CATEGORIA.PROJECTIL])),
  ...Object.fromEntries(Object.values(DECORAT).map((t) => [t, CATEGORIA.DECORAT])),
});

/** Totes les entitats que l'ART ha de saber fer amb crearVisual(tipus). */
export const TIPUS_VISUALS = Object.freeze(Object.keys(CATEGORIA_DE_TIPUS));

/* ─────────────────────────── ANIMACIONS ─────────────────────────── */

export const ANIM = Object.freeze({
  REPOS: 'repos',
  CAMINAR: 'caminar',
  CORRER: 'correr',
  CAVAR: 'cavar',
  PORTAR: 'portar',
  ATACAR: 'atacar',
  DISPARAR: 'disparar',
  ESPECIAL: 'especial',
  FERIT: 'ferit',
  ESTABORNIT: 'estabornit',
  DORMIR: 'dormir',
  MENJAR: 'menjar',
  ENTRENAR: 'entrenar',
  LLEGIR: 'llegir',
  TREBALLAR: 'treballar',
  CELEBRAR: 'celebrar',
  PENJAT: 'penjat',
  FUGIR: 'fugir',
  PLORAR: 'plorar',
  ATORDIT: 'atordit',
});

/** Animacions obligatòries dels monstres (inclosa `penjat`, la Mà els agafa). */
export const ANIM_OBLIGATORIES = Object.freeze(['repos', 'caminar', 'atacar', 'ferit', 'estabornit', 'penjat']);
/** Invasors: no s'agafen amb la Mà; no cal `penjat`. */
export const ANIM_OBLIGATORIES_HEROI = Object.freeze(['repos', 'caminar', 'atacar', 'ferit', 'estabornit']);

/** Si un model no té una animació, usa la substituta (i, si tampoc, 'repos'). */
export const ANIM_SUBSTITUTA = Object.freeze({
  correr: 'caminar', fugir: 'correr', portar: 'caminar', cavar: 'atacar', treballar: 'atacar',
  disparar: 'atacar', especial: 'atacar', dormir: 'estabornit', menjar: 'repos', entrenar: 'atacar',
  llegir: 'repos', celebrar: 'repos', plorar: 'ferit', atordit: 'ferit',
});

/** Icones d'estat que es poden mostrar damunt del cap (entitat.icones). */
export const ICONA = Object.freeze({
  SON: 'son', GANA: 'gana', ENFADAT: 'enfadat', VAGA: 'vaga', ATORDIT: 'atordit',
  ENGANXAT: 'enganxat', ESPANTAT: 'espantat', HORROR: 'horror', NIVELL: 'nivell', CURA: 'cura',
  RAPID: 'rapid', // R14.5 · espardenyada: el dibuix de 11 px el pinta IAGUS a barres.js
});

/* ─────────────────────────── ORDRES I MODES ─────────────────────────── */

export const MODE = Object.freeze({
  MA: 'ma',               // per defecte: cavar, agafar, deixar, espardenyada
  SALA: 'sala',           // modeTipus = SALA.*
  TRAMPA: 'trampa',       // modeTipus = TRAMPA.*
  PORTA: 'porta',         // modeTipus = PORTA.*
  ENCANTERI: 'encanteri', // modeTipus = ENCANTERI.*
  VENDRE: 'vendre',       // vendre sales, trampes o portes (retorna el 50 %)
});

export const ENCANTERI = Object.freeze({
  CRIDA_BUTONI: 'crida_butoni',
  QUE_VE: 'que_ve_el_butoni',
  HERBES: 'herbes_iaia',
  BUFADA: 'bufada_bubota',
  FOC: 'foc_falla',
  POSSESSIO: 'possessio',
});

export const FASE = Object.freeze({ MENU: 'menu', JOC: 'joc', VICTORIA: 'victoria', DERROTA: 'derrota' });

/* ─────────────────────────── ESDEVENIMENTS ─────────────────────────── */
/**
 * Bus d'esdeveniments. Usa SEMPRE aquestes constants (mai strings escrits a mà).
 * Entre parèntesis: qui l'emet. Les dades viatgen en un sol objecte.
 */
export const EV = Object.freeze({
  // Cicle de joc (NUCLI)
  JOC_INICI: 'joc:inici',                   // {}
  JOC_PAUSA: 'joc:pausa',                   // { pausat }
  JOC_VELOCITAT: 'joc:velocitat',           // { velocitat }
  JOC_MINUT: 'joc:minut',                   // { hora, minut }   cada minut de joc
  JOC_HORA_EN_PUNT: 'joc:hora_en_punt',     // { hora }          dia de paga i campana del Micalet
  JOC_FI: 'joc:fi',                         // { resultat: 'victoria'|'derrota', motiu, bunyols, estadistiques }
  // V-13 · la intro ha acabat (salt amb Esc, toc o final). L'emet MOTOR.
  // Existix perquè `motor/intro.js` ja l'emetia com a cadena solta i ningú no la
  // podia sentir sense repetir el text a mà: un esdeveniment invisible.
  INTRO_ACABADA: 'intro:acabada',           // { motiu }

  // Mapa i sales (NUCLI, quan algú hi escriu)
  MAPA_CANVI: 'mapa:canvi',                 // { x, z }
  MAPA_CANVI_LOT: 'mapa:canvi_lot',         // { caselles: [{x,z}, ...] }
  SALA_CREADA: 'sala:creada',               // { id, tipus }
  SALA_CANVIADA: 'sala:canviada',           // { id, tipus }
  SALA_ELIMINADA: 'sala:eliminada',         // { id, tipus, caselles }

  // Entitats (NUCLI, quan algú hi escriu; JUGABILITAT per a ferides i nivells)
  ENTITAT_CREADA: 'entitat:creada',         // { id, tipus }
  ENTITAT_ELIMINADA: 'entitat:eliminada',   // { id, tipus }
  ENTITAT_FERIDA: 'entitat:ferida',         // { id, dany, font }       (JUGABILITAT)
  ENTITAT_ESTABORNIDA: 'entitat:estabornida', // { id }                  (JUGABILITAT)
  ENTITAT_NIVELL: 'entitat:nivell',         // { id, nivell }           (JUGABILITAT)

  // Entrada (MOTOR): diu QUÈ s'ha clicat. La JUGABILITAT decidix què vol dir.
  CLIC_CASELLA: 'entrada:clic_casella',     // { x, z, boto: 0|2, mods: {shift, ctrl, alt} }
  ARROSSEGAR: 'entrada:arrossegar',         // { x0, z0, x1, z1, boto }   rectangle de caselles, en soltar
  CLIC_ENTITAT: 'entrada:clic_entitat',     // { id, boto, mods }
  SOBRE_CASELLA: 'entrada:sobre_casella',   // { x, z } | { x: null }    quan canvia la casella davall del cursor
  TECLA: 'entrada:tecla',                   // { codi }   tecles que no usa la càmera (KeyboardEvent.code)

  // La Mà (JUGABILITAT, després de validar)
  MA_AGAFAT: 'ma:agafat',                   // { id }
  MA_DEIXAT: 'ma:deixat',                   // { id, x, z }
  MA_BUFETADA: 'ma:bufetada',               // { id }

  // Interfície → joc (CONTINGUT)
  MODE_CANVI: 'ui:mode',                    // { mode, tipus }

  // Economia i progrés (JUGABILITAT)
  RECURSOS_CANVI: 'recursos:canvi',         // { caramels, por, delta: {caramels, por}, motiu }   (el NUCLI, via ctx.canviarRecursos)
  RECERCA_INICI: 'recerca:inici',           // { tipus, categoria, cost }   (JUGABILITAT, cada fitxa)
  RECERCA_PROGRES: 'recerca:progres',       // { tipus, punts, cost }
  RECERCA_COMPLETA: 'recerca:completa',     // { tipus, categoria, nom }
  ONADA_INICI: 'onada:inici',               // { num, nom }
  CRIATURA_ARRIBA: 'criatura:arriba',       // { id, tipus, primera }
  INVASOR_NOU: 'invasor:nou',               // { id, tipus, primera }
  ALERTA: 'alerta',                         // { tipus, x, z }   tipus: atac|perola|robatori|gana|son|vaga|sac_ple|sense_caramels|excavador|sense_lloc
  MENTORA: 'mentora:dir',                   // { clau, params, prioritat }   prioritat 0 (xarrada) … 3 (urgent)

  // Presentació: ningú decidix res amb aquests; només es veu i se sent
  FX: 'fx',                                 // { tipus, x, y, z, escala, color }   (l'escolta l'ART)
  SO: 'so',                                 // { nom, x, z, volum }               (l'escolta el CONTINGUT)
  MUSICA: 'musica',                         // { pista }   menu|intro_joc|mapa|festa|calma|combat|entrada_mora|crema  (null atura; no és una pista)
  CAMERA_ANAR: 'camera:anar',               // { x, z, suau }   (l'escolta el MOTOR)
  CAMERA_SACSEJAR: 'camera:sacsejar',       // { intensitat, durada }
  CINEMATICA: 'cinematica',                 // { nom: 'crema'|'derrota'|'drac'|'entrada_mussa' }
});

/** Efectes visuals que l'ART ha de saber fer (EV.FX.tipus). */
export const FX = Object.freeze([
  'pols', 'espurnes', 'caramels', 'fum', 'foc', 'explosio', 'traca', 'cor', 'cura', 'esglai',
  'portal', 'confeti', 'estrelles', 'notes_musica', 'nivell', 'boira_aigua', 'enganxos',
]);

/** Sons que el CONTINGUT ha de saber fer (EV.SO.nom). */
export const SO = Object.freeze([
  'cavar', 'colonitzar', 'fortificar', 'caramels', 'agafar', 'deixar', 'bufetada', 'construir',
  'vendre', 'alerta', 'campana', 'cop', 'cop_fort', 'estabornit_monstre', 'heroi_fuig', 'plor',
  'riure_xiquet', 'truc_o_tracte', 'masclet', 'traca', 'foc', 'cura', 'esglai', 'portal',
  'encanteri', 'recerca', 'nivell', 'victoria', 'derrota', 'clic', 'error', 'pas', 'cacareig',
  'xiulet', 'ventallada', 'mascleta', 'menjar', 'roncar', 'bunyol', 'trinquet_pilota', 'desbloqueig', 'tirori',
]);

/** Pistes de música (EV.MUSICA.pista). `null` atura la música i no s'afig ací. */
export const MUSICA = Object.freeze([
  'menu', 'intro_joc', 'mapa', 'festa', 'calma', 'combat', 'entrada_mora', 'crema',
]);

/** Textures de terreny que pot oferir l'ART amb texturaTerreny(nom). */
export const TEXTURA_TERRENY = Object.freeze([
  'roca', 'terra', 'terra_dalt', 'veta', 'torro', 'sol', 'sol_monstres', 'sol_herois',
  'mur_fort', 'aigua', 'ruina', 'porta_herois', 'amagat',
]);
