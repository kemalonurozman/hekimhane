import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const KOK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const UZANTILI = /\.(?:[cm]?[jt]sx?|json)$/;

export async function resolve(spec, ctx, next) {
  let taban = null;
  if (spec.startsWith('@/')) taban = path.join(KOK, spec.slice(2));
  else if ((spec.startsWith('./') || spec.startsWith('../')) && ctx.parentURL?.startsWith('file:'))
    taban = path.resolve(path.dirname(fileURLToPath(ctx.parentURL)), spec);
  if (taban) {
    if (UZANTILI.test(taban) && existsSync(taban)) return next(pathToFileURL(taban).href, ctx);
    for (const aday of [taban + '.ts', taban + '.tsx', path.join(taban, 'index.ts')])
      if (existsSync(aday)) return next(pathToFileURL(aday).href, ctx);
  }
  return next(spec, ctx);
}
