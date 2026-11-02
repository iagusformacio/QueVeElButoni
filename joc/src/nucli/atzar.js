/**
 * Generador de nombres aleatoris amb llavor (mulberry32), perquè les partides
 * i les proves es puguen repetir. Propietari: COORDINADOR.
 *
 *   ctx.atzar()            → [0, 1)
 *   ctx.atzar.enter(a, b)  → enter entre a i b (inclosos)
 *   ctx.atzar.triar(llista)
 */
export function crearAtzar(llavor = 1234) {
  let s = llavor >>> 0;
  const atzar = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  atzar.enter = (a, b) => a + Math.floor(atzar() * (b - a + 1));
  atzar.entre = (a, b) => a + atzar() * (b - a);
  atzar.triar = (llista) => llista[Math.floor(atzar() * llista.length)];
  atzar.probabilitat = (p) => atzar() < p;
  return atzar;
}
