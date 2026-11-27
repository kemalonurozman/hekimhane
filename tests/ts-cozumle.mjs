// node --test için: uzantısız göreli importlara .ts ekler, '@/x' → proje kökü/x.
// Kullanım: node --import ./tests/ts-cozumle.mjs --test tests/
import { register } from 'node:module';
register('./ts-cozumle-kanca.mjs', import.meta.url);
