import { NextResponse, type NextRequest } from 'next/server';
import { dogrulanmisOturum } from '@/lib/panel-oturum';
import { kurumAra, kurumIstemcisi } from '@/lib/kurum-sunucu';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';

/** GET ?q=&il= → panel "Çalıştığı kurum" seçicisi: kayıtlı hastane ve klinikler (yalnız herkese açık alanlar). */
export async function GET(request: NextRequest) {
  if (!(await dogrulanmisOturum(request))) return NextResponse.json({ error: 'Giriş yapılmamış' }, { status: 401 });
  const q = (request.nextUrl.searchParams.get('q') || '').slice(0, 80);
  const il = (request.nextUrl.searchParams.get('il') || '').slice(0, 40) || null;
  try {
    return NextResponse.json({ sonuclar: await kurumAra(kurumIstemcisi(), q, il) });
  } catch {
    return NextResponse.json({ sonuclar: [], error: 'Arama şu an yapılamadı.' }, { status: 500 });
  }
}
