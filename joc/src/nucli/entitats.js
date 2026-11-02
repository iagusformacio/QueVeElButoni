/**
 * Registre d'entitats: tot el que es mou o es pot agafar (monstres, invasors, items,
 * trampes, portes, projectils, decorats). Propietari: COORDINADOR.
 *
 * REGLA D'OR DE LA SEPARACIÓ:
 *   - La JUGABILITAT crea, mou i canvia les entitats (posició, anim, vida, icones…).
 *   - El MOTOR les dibuixa: a cada fotograma copia x, y, z, rot al model que li dona l'ART
 *     i crida visual.actualitzar(dt, entitat).
 *   - Ningú fora de la JUGABILITAT escriu en una entitat (excepte el camp reservat «_vis» del MOTOR).
 *
 * Forma d'una entitat (camps del contracte):
 * {
 *   id: number,                // assignat pel registre
 *   tipus: string,             // MONSTRE.* | HEROI.* | ITEM.* | TRAMPA.* | PORTA.* | PROJECTIL.* | DECORAT.*
 *   categoria: string,         // CATEGORIA.* (deduïda del tipus)
 *   bandol: number,            // BANDOL.*
 *   x, y, z: number,           // posició en el món (y = 0 és el sòl)
 *   rot: number,               // gir en radians; 0 = mirant cap a +Z;  rot = atan2(dx, dz)
 *   anim: string,              // ANIM.*
 *   animVel: number,           // multiplicador de velocitat d'animació (1 = normal)
 *   vida, vidaMax: number,
 *   nivell: number,            // 1..10
 *   enMa: boolean,             // la porta la Mà de la Iaia
 *   portant: null | { tipus: 'caramels', quantitat } | { tipus: 'entitat', id } | { tipus: 'item', item },
 *   icones: string[],          // ICONA.* que es mostren damunt del cap
 *   visible: boolean,
 *   escala: number,            // 1 per defecte
 *   variant: number,           // 0..n (colors o detalls alternatius)
 *   dades: object,             // lliure per a la JUGABILITAT
 *   _vis: any                  // reservat per al MOTOR (el seu objecte visual). Ningú més el toca.
 * }
 */
import { EV, CATEGORIA, CATEGORIA_DE_TIPUS, BANDOL, ANIM } from './contracte.js';

const BANDOL_PER_CATEGORIA = {
  [CATEGORIA.MONSTRE]: BANDOL.MONSTRES,
  [CATEGORIA.HEROI]: BANDOL.HEROIS,
  [CATEGORIA.TRAMPA]: BANDOL.MONSTRES,
  [CATEGORIA.PORTA]: BANDOL.MONSTRES,
};

export class Entitats {
  constructor(bus) {
    this.bus = bus;
    this._ents = new Map();
    this._seguent = 1;
  }

  /**
   * Crea una entitat. «props» sobreescriu els valors per defecte.
   *   entitats.crear('butoni', { x: 24.5, z: 22.5 })
   */
  crear(tipus, props = {}) {
    const categoria = CATEGORIA_DE_TIPUS[tipus];
    if (!categoria) throw new Error(`[entitats] tipus desconegut: «${tipus}»`);
    const ent = {
      id: this._seguent++,
      tipus,
      categoria,
      bandol: BANDOL_PER_CATEGORIA[categoria] ?? BANDOL.NEUTRAL,
      x: 0, y: 0, z: 0, rot: 0,
      anim: ANIM.REPOS, animVel: 1,
      vida: 1, vidaMax: 1, nivell: 1,
      enMa: false, portant: null, icones: [], visible: true,
      escala: 1, variant: 0,
      dades: {},
      _vis: null,
      ...props,
    };
    ent.id = this._seguent - 1; // l'id no es pot sobreescriure
    this._ents.set(ent.id, ent);
    this.bus?.emit(EV.ENTITAT_CREADA, { id: ent.id, tipus });
    return ent;
  }

  eliminar(id) {
    const ent = this._ents.get(id);
    if (!ent) return;
    this._ents.delete(id);
    this.bus?.emit(EV.ENTITAT_ELIMINADA, { id, tipus: ent.tipus });
  }

  get(id) { return this._ents.get(id) ?? null; }
  existix(id) { return this._ents.has(id); }
  get quantitat() { return this._ents.size; }

  /** Totes les entitats (llista nova; es pot modificar el registre mentre es recorre). */
  totes() { return [...this._ents.values()]; }
  filtre(fn) { return this.totes().filter(fn); }
  perTipus(tipus) { return this.filtre((e) => e.tipus === tipus); }
  perCategoria(cat) { return this.filtre((e) => e.categoria === cat); }
  perBandol(b) { return this.filtre((e) => e.bandol === b); }
  comptar(fn) { let n = 0; for (const e of this._ents.values()) if (fn(e)) n++; return n; }

  /**
   * Entitats dins d'un radi (en unitats del món), ordenades de més a menys pròximes.
   *   entitats.aprop(x, z, 3, (e) => e.bandol === BANDOL.HEROIS)
   */
  aprop(x, z, radi, filtre = null) {
    const r2 = radi * radi;
    const res = [];
    for (const e of this._ents.values()) {
      const dx = e.x - x, dz = e.z - z;
      const d2 = dx * dx + dz * dz;
      if (d2 <= r2 && (!filtre || filtre(e))) res.push([d2, e]);
    }
    res.sort((a, b) => a[0] - b[0]);
    return res.map((r) => r[1]);
  }

  /** La més pròxima que complix el filtre (o null). */
  mesProxima(x, z, radi, filtre = null) {
    return this.aprop(x, z, radi, filtre)[0] ?? null;
  }

  /** Mou una entitat i n'actualitza l'orientació cap a on va. */
  moure(ent, x, z, orientar = true) {
    if (orientar) {
      const dx = x - ent.x, dz = z - ent.z;
      if (dx * dx + dz * dz > 1e-6) ent.rot = Math.atan2(dx, dz);
    }
    ent.x = x; ent.z = z;
  }
}
