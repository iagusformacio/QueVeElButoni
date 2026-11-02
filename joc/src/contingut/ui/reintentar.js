/** Els botons de tornar a jugar ometen les intros que ja s'han vist. */
export function urlReintentSenseIntro(href) {
  const url = new URL(href);
  url.searchParams.set('repetir', '1');
  url.searchParams.delete('intro');
  return url.href;
}

export function tornarAProvar(loc = globalThis.location) {
  if (!loc?.href) return false;
  try {
    const href = urlReintentSenseIntro(loc.href);
    if (typeof loc.assign === 'function') loc.assign(href);
    else loc.href = href;
    return true;
  } catch {
    try { loc.reload?.(); return true; } catch { return false; }
  }
}
