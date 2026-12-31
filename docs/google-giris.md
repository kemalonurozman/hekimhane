# Google ile giriş — kurulum

Düğme, `NEXT_PUBLIC_GOOGLE_CLIENT_ID` tanımlı değilse gizlidir.

1. Google Cloud: ayrı "Hekimhane" projesi → Google Auth Platform.
2. Branding: ad Hekimhane, logo, ana sayfa `https://www.hekimhane.com.tr`, gizlilik `/gizlilik`, koşullar `/kullanim`,
   yetkili alan adı `hekimhane.com.tr` (Search Console'da aynı Google hesabıyla doğrulanmış olmalı). Audience: External, In production.
3. Data Access: yalnız `openid`, `email`, `profile`.
4. Clients → Web application → Authorized redirect URI: `https://www.hekimhane.com.tr/api/auth/google/callback`
5. Supabase → Authentication → Sign In / Providers → Google: aç, Client ID + Secret gir. "Skip nonce check" KAPALI kalsın.
6. Vercel (Production): `NEXT_PUBLIC_GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` → yeniden yayınla (ilki derlemede gömülür).

Google girişi e-posta listesine kayıt yapmaz (ticari ileti izni yok).
