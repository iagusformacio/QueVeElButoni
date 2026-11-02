/** R19.5. Multiplicador pur de por causada; no aplica dany ni toca recursos.
 * Una parella absent és neutra. Les parelles i factors viuen a equilibri.json.
 * Aquesta funció no connecta encara l'efecte visual ni el combat al joc.
 */
export function multiplicadorPorInvasor(equilibri, tipusInvasor, tipusMonstre) {
  if (typeof tipusInvasor !== 'string' || typeof tipusMonstre !== 'string') return 1;
  const cfg = equilibri?.porsInvasors;
  const parella = cfg?.perTipus?.[tipusInvasor];
  if (!parella) return 1;
  const valor = tipusMonstre === parella.especial ? cfg.factorEspecial
    : tipusMonstre === parella.resistent ? cfg.factorResistencia : 1;
  return typeof valor === 'number' && Number.isFinite(valor) && valor > 0 ? valor : 1;
}
