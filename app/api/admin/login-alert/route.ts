import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { ADMIN_EMAIL, adminGirisUyarisi } from '@/lib/admin-giris-uyari';

// Admin hesabına giriş yapıldığında uyarı maili gönderir.
// Token, istemcinin başarılı girişten hemen sonra gönderdiği access_token'dır;
// getUser ile doğrulanır (yalnızca gerçek admin oturumu tetikleyebilir).
export async function POST(req: NextRequest) {
  try {
    const auth = req.headers.get('authorization') || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    if (!token) return NextResponse.json({ error: 'token yok' }, { status: 401 });

    const anon = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { auth: { autoRefreshToken: false, persistSession: false } },
    );
    const { data: { user }, error } = await anon.auth.getUser(token);
    if (error || !user || user.email !== ADMIN_EMAIL) {
      return NextResponse.json({ error: 'yetkisiz' }, { status: 403 });
    }

    await adminGirisUyarisi(req.headers);

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'hata' }, { status: 400 });
  }
}
