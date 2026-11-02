/**
 * Entrada de nivell des del mapa: la B17 va abans de la primera partida.
 * La V-13 global (`motor.intro`) és un camí diferent i no passa per ací.
 */
import { NIVELLS_INTRO } from '../art/vinyetes_intro.js';

function parametres(valor) {
  if (valor instanceof URLSearchParams) return valor;
  return new URLSearchParams(typeof valor === 'string' ? valor : '');
}

/** La B17 només acompanya un nivell de La Terreta obert des de la porta. */
export function calIntroB17(cerca, nivellId) {
  const p = parametres(cerca);
  return p.has('jugar')
    && !p.has('intro')
    && p.get('repetir') !== '1'
    && NIVELLS_INTRO.includes(nivellId);
}

/** Carrega i acaba la B17 abans que `main.js` cride `ctx.iniciarPartida()`. */
export async function prepararIntroB17(ctx, cerca, nivellId) {
  if (!calIntroB17(cerca, nivellId)) return { intentada: false, reproduida: false };
  const intro = ctx?.serveis?.obtenir?.('motor.intro_nivell');
  if (typeof intro?.carregar !== 'function' || typeof intro?.reproduir !== 'function') {
    ctx?.log?.('motor.entrada_nivell', 'intro B17 absent; s’inicia sense intro');
    return { intentada: true, reproduida: false, motiu: 'servei_absent' };
  }
  try {
    await intro.carregar();
    const resultat = await intro.reproduir(nivellId);
    if (ctx?.estat?.flags) ctx.estat.flags['intro.b17.reproduida'] = nivellId;
    return { intentada: true, reproduida: resultat !== false, resultat };
  } catch (err) {
    ctx?.log?.('motor.entrada_nivell', 'intro B17', err?.message ?? err);
    return { intentada: true, reproduida: false, motiu: 'error', error: err?.message ?? String(err) };
  }
}

export default { calIntroB17, prepararIntroB17 };
