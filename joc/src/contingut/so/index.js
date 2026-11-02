/**
 * Paquet SO (S-04).
 * -----------------
 * Reexporta sintetitzador + efectes + musica en l'ordre que `main.js`
 * espera dins de PAQUETS.flat(). El servei 'so' el registra NOMÉS
 * sintetitzador.js; els altres dos el muten. Aquest fitxer no registra
 * res de nou.
 */
import sintetitzador from './sintetitzador.js';
import efectes from './efectes.js';
import musica from './musica.js';

export default [sintetitzador, efectes, musica];
