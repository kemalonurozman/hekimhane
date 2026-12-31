/**
 * Giriş sonrası dönülecek adres: yalnız bu sitenin içindeki bir yol kabul edilir.
 * "https://…", "//site", "/\site", "@site" gibi başka siteye götüren değerler varsayılana düşer.
 */
export function guvenliYol(yol: string | null | undefined, varsayilan = '/panel'): string {
  if (!yol || !yol.startsWith('/')) return varsayilan;
  try {
    const kok = 'https://ic.invalid';
    const u = new URL(yol, kok);
    if (u.origin !== kok || u.pathname.startsWith('//')) return varsayilan;
    return u.pathname + u.search + u.hash;
  } catch {
    return varsayilan;
  }
}
