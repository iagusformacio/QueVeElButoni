/**
 * PROVA · els quatre mòduls d'UI que s'han integrat el 30/10 (PROFESSOR)
 * ----------------------------------------------------------------------
 * `porta_marcador.js` ja té la seua prova amb DOM simulat. Estos quatre
 * (`onada_hud`, `onada_cares`, `iaia_reserva` i el propi `porta_marcador`) han
 * d'aguantar-se en el pitjor cas possible abans que ho descobrisca el porter:
 *
 *   1. **Sense DOM** (`document` inexistent): `init` no ha de llançar. Si llança,
 *      `main.js` deixa el joc sense arrancar i la pantalla es queda en «carregant».
 *   2. **Sense serveis** (`servei` de jocs absent): `tick`/`frame` no han de
 *      llançar; han de fer com si no tingueren dades.
 *   3. **`dispose`** sempre ha de ser cridable, inclús si `init` no ha acabat.
 *
 * No comprova res visual: això és del porter. Comprova que no peta.
 */
import test from 'node:test';
import assert from 'node:assert/strict';

import onadaHud from '../src/contingut/ui/onada_hud.js';
import onadaCares from '../src/contingut/ui/onada_cares.js';
import iaiaReserva from '../src/contingut/ui/iaia_reserva.js';
import portaMarcador from '../src/contingut/ui/porta_marcador.js';

const MODULS = [
  ['onada_hud', onadaHud],
  ['onada_cares', onadaCares],
  ['iaia_reserva', iaiaReserva],
  ['porta_marcador', portaMarcador],
];

/** Context mínim, sense DOM i sense cap servei de joc. */
function ctxPelat(extra = {}) {
  return {
    doc: null,
    mapa: { amplada: 48, alcada: 48 },
    dades: { nivell: {}, equilibri: {} },
    estat: { nivell: { fase: 'menu', onada: 0 }, temps: { segons: 0 } },
    serveis: { obtenir: () => undefined },
    bus: { on: () => () => {}, emit: () => {} },
    t: (k) => k,
    log: () => {},
    ...extra,
  };
}

for (const [nom, modul] of MODULS) {
  test(`${nom} · init sense DOM no llança`, () => {
    assert.doesNotThrow(() => modul.init?.(ctxPelat()));
  });

  test(`${nom} · tick/frame sense res no llança`, () => {
    const api = (() => { try { return modul.init?.(ctxPelat()); } catch { return null; } })();
    assert.doesNotThrow(() => modul.tick?.(0.05, ctxPelat()));
    assert.doesNotThrow(() => modul.frame?.(0.05, ctxPelat()));
    assert.doesNotThrow(() => modul.dispose?.());
    // Un segon dispose tampoc no ha de peta.
    assert.doesNotThrow(() => modul.dispose?.());
    void api;
  });

  test(`${nom} · declara el contracte i no registra serveis`, () => {
    assert.equal(typeof modul.id, 'string');
    assert.ok(modul.id.length > 0);
    assert.ok(modul.contracte, 'ha de portar la versió del contracte');
    assert.equal(typeof modul.contracte, 'string');
    assert.equal(modul.serveis, undefined, 'cap mòdul d\'estos no ha de registrar serveis des del mòdul');
  });
}
