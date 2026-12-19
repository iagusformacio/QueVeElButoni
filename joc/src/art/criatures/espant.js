/**
 * R19.2 · «ELS MONSTRES NO PEGUEN: ESPANTEN».
 * -------------------------------------------------------------------------
 * Animació «BU!» compartida per tots els monstres. El joc demana `atacar` quan
 * un monstre té un xiquet a mà: en lloc d'un colp, el monstre fa un bot i una
 * escomesa de por — s'arronsa, s'infla de colp, alça els braços, obri la boca,
 * tira el cap cap avant (a la cara del xiquet) i es desinfla tremolant.
 *
 * Cap colp, cap sang: els xiquets s'espanten, boten, criden i fugen plorant.
 *
 * Per què un mòdul i no nou còpies: els nou monstres tenen ossos diferents
 * (el Drac no té braços, la Bubota té mandíbula, el Butoni té orelles i cua…) i
 * així la corba de l'ensurt és **la mateixa per a tots** i es pot ajustar d'una
 * volta. El posador ignora en silenci els ossos que un monstre no té.
 *
 * Propietari: CAIXA. Llicència del projecte.
 */

/** Durada d'un cicle complet d'ensurt, en segons. */
export const DURADA_ESPANT = 1.15;

/** Tanca un valor dins de 0..1. */
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);

/** Suavitza 0..1 (smoothstep): eixida i arribada sense xafades. */
const suau = (x) => { const c = Math.max(0, Math.min(1, x)); return c * c * (3 - 2 * c); };

/** Tros de temps clavat dins d'una finestra [a,b] → 0..1. */
const tram = (t, a, b) => (b <= a ? (t >= b ? 1 : 0) : Math.max(0, Math.min(1, (t - a) / (b - a))));

/**
 * Crea l'animació «BU!».
 *
 * Fases (fracció del cicle):
 *   0,00–0,26  s'arronsa i aguanta l'alé (prepara l'ensurt)
 *   0,26–0,42  **BU!** — s'infla i pega un bot, braços amunt, cap arrere
 *   0,42–0,66  la cara se li tira cap avant, boca oberta del tot, ulls clucs?
 *              No: ulls ben oberts (l'emissiu no es toca des d'ací; si el motor
 *              vol el llampec, cridi `visual.flash(0xffe08a)` en este instant)
 *   0,66–0,88  es desinfla tremolant (li queda el rampell)
 *   0,88–1,00  torna a la pose de repós
 *
 * @param {object} [opcions]
 * @param {number} [opcions.inflat]  quant s'infla el pit (0,12 = 12 %)
 * @param {number} [opcions.salt]    quant s'alça del sòl en el bot (unitats de món)
 * @param {number} [opcions.durada]  durada del cicle en segons
 * @param {string|null} [opcions.boca] os de la mandíbula/bec, si en té
 * @param {string[]} [opcions.bracs]   ossos dels braços (per defecte, els normals)
 * @param {string[]} [opcions.avantbracs]
 * @param {string|null} [opcions.cua]
 * @param {string|null} [opcions.coll]
 * @param {boolean} [opcions.orelles] si té orelles que es redrecen (Butoni)
 * @returns {(t: number, p: object) => void}
 */
export function crearAnimEspantar({
  inflat = 0.16,
  salt = 0.035,
  durada = DURADA_ESPANT,
  boca = null,
  bracs = ['bracEsq', 'bracDret'],
  avantbracs = ['avantbracEsq', 'avantbracDret'],
  cua = null,
  coll = null,
  orelles = false,
  bracX = -0.45,
  bracZ = 2.55,
  avantX = -0.55,
} = {}) {
  return function animEspantar(t, p) {
    if (!p) return;
    const c = ((t % durada) + durada) % durada / durada;

    // Fases
    const arronsa = suau(tram(c, 0.00, 0.26));                 // 0 → 1 mentre s'ajup
    const esclata = suau(tram(c, 0.26, 0.42));                 // 0 → 1 el «BU!»
    const tira = suau(tram(c, 0.42, 0.66));                    // la cara cap avant
    const calma = suau(tram(c, 0.66, 0.94));                   // es desinfla
    const aterra = Math.sin(Math.PI * tram(c, 0.69, 0.93)) ** 2;

    // El cos: primer avall, després el bot, després arrere i, al final, repós.
    const puja = salt * 1.25 * suau(tram(c, 0.26, 0.49)) * (1 - suau(tram(c, 0.49, 0.74)));
    const avall = arronsa * (1 - esclata) * 0.020 + aterra * 0.009;
    const tremolor = Math.sin(c * 48) * 0.004 * aterra;

    // Inflat: màxim al pic del «BU!» i es desfà a poc a poc.
    const ple = esclata * (1 - calma);

    if (p.pos) {
      p.pos('arrel', 0, puja - avall + tremolor, 0);
      p.pos('maluc', 0, -0.010 * arronsa * (1 - esclata), 0);
      p.pos('cos', 0, 0.006 * ple, 0);
      p.pos('cap', 0, 0.004 * ple, 0.006 * ple * (1 - tira * 0.5));
    }

    // El pit s'infla (escala del cos) i el cap s'allarga en la bocada.
    if (p.escala) {
      p.escala('cos', 1 + inflat * ple, 1 + inflat * 0.55 * ple, 1 + inflat * ple);
      p.escala('cap', 1 + 0.05 * ple, 1 + 0.09 * ple, 1 + 0.05 * ple);
    }

    // Postura: s'ajup (cap avall, esquena doblada) → s'alça de colp → tira cap avant.
    if (p.rot) {
      // El pit s'obri (una mica arrere) però el coll i el cap es tiren cap al xiquet.
      const dxCos = 0.28 * arronsa * (1 - esclata) + 0.10 * ple + 0.16 * tira * (1 - calma);
      p.rot('cos', dxCos, 0, 0);
      p.rot('maluc', -0.10 * arronsa * (1 - esclata) + 0.05 * ple, 0, 0);
      if (coll) p.rot(coll, 0.22 * arronsa * (1 - esclata) + 0.10 * ple + 0.24 * tira * (1 - calma), 0, 0);
      const dxCap = 0.30 * arronsa * (1 - esclata) + 0.04 * ple + 0.22 * tira * (1 - calma);
      p.rot('cap', dxCap, Math.sin(t * 5.5) * 0.05 * ple, 0);
      if (boca) p.rot(boca, 0.18 * arronsa * (1 - calma) + 0.85 * ple, 0, 0);
      if (orelles) {
        p.rot('orellaEsq', 0, 0, -0.20 - 0.45 * ple);
        p.rot('orellaDreta', 0, 0, 0.20 + 0.45 * ple);
      }
      // Braços: recollits a l'arronsada i ben amunt en el «BU!».
      bracs.forEach((os, i) => {
        if (!os) return;
        const signe = i === 0 ? -1 : 1;
        const pujaBrac = bracX * (0.25 + 0.75 * ple) + 0.12 * arronsa * (1 - esclata);
        p.rot(os, pujaBrac, 0, signe * (0.18 + bracZ * ple));
      });
      avantbracs.forEach((os, i) => {
        if (!os) return;
        const signe = i === 0 ? -1 : 1;
        p.rot(os, avantX * ple, 0, signe * -0.10 * ple);
      });
      if (cua) {
        p.rot(cua, -0.20 - 0.45 * ple, Math.sin(t * 9) * 0.35 * ple, 0);
      }
    }
  };
}

/**
 * R19.2 · El xiquet espantat: bota, es tapa la cara i fuig plorant.
 * Es la variant per a `atacar` del COSTAT DEL XIQUET si mai se li demana:
 * els invasors no ataquen a ningú, però el contracte obliga a tindre `atacar`.
 */
export function crearAnimEspantarXiquet({ durada = 1.1 } = {}) {
  return function animEspantarXiquet(t, p) {
    if (!p) return;
    const c = ((t % durada) + durada) % durada / durada;
    const bota = Math.sin(clamp01(c / 0.35) * Math.PI);
    const por = suau(clamp01(c / 0.25)) * (1 - suau(tram(c, 0.72, 1)));
    if (p.pos) {
      p.pos('arrel', 0, bota * 0.045, 0);
      p.pos('maluc', 0, 0, -0.02 * por);
    }
    if (p.rot) {
      p.rot('cos', -0.28 * por, 0, 0);
      p.rot('cap', -0.22 * por, 0.12 * Math.sin(t * 12) * por, 0.10 * por);
      p.rot('bracEsq', -2.40 * por, 0, 0.35 * por);
      p.rot('bracDret', -2.35 * por, 0, -0.35 * por);
      p.rot('avantbracEsq', -0.90 * por, 0, 0);
      p.rot('avantbracDret', -0.90 * por, 0, 0);
    }
  };
}

