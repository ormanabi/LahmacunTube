# LahmacunTube

<p align="center">
  <img src="public/lahmacun-logo.png" alt="LahmacunTube" width="120">
</p>

<h3 align="center">LahmacunTube — Çıtır Videolar, Snips Kısa Klipler ve Topluluk Platformu</h3>

<p align="center">
  <a href="https://ormanabi.github.io/LahmacunTube/"><strong>🌐 Canlı Web Sitesi</strong></a> ·
  <a href="https://github.com/ormanabi/LahmacunTube/releases/latest/download/LahmacunTube.exe"><strong>💻 Windows (.EXE) İndir</strong></a> ·
  <a href="https://github.com/ormanabi/LahmacunTube/releases/latest/download/LahmacunTube.apk"><strong>🤖 Android (.APK) İndir</strong></a>
</p>

---

## Öne Çıkan Özellikler

- **LahmacunTube Marka & Özel Logo**: Açık ve koyu tema destekli modern video platformu arayüzü.
- **Kurucu Admin (`@Gekdake`)**: Otomatik Süper Admin yetkisi, doğrulama rozeti (✓) ve kurucu dokunulmazlığı.
- **Gelişmiş Rol & Yetki Sistemi**:
  - Üyeleri tek tıkla **Admin (`admin`)**, **Moderatör (`moderator`)**, **VIP (`vip`)** veya **Üye (`user`)** yapma.
  - Kişiye özel **10 ayrı yetki kutucuğu** (`Rol & Yetki Verme`, `Kanal Doğrulama ✓`, `Video Moderasyonu`, `Vitrine Video Sabitleme`, `Yorum Moderasyonu`, `Ban & Uyarı`, `Susturma (Mute)`, `Yasaklı Kelimeler`, `Canlı Duyuru`, `Özellik Bayrakları`).
- **Google ile Giriş (OAuth 2.0) & Supabase Desteği**: Hem anında yerel/web çalışma modu hem de gerçek Google Cloud OAuth Client ID + Supabase PostgreSQL (`supabase/migrations/000..021`) entegrasyonu.
- **Çoklu Platform**:
  - 🌐 **Web**: GitHub Pages (`dist-web/`) + Next.js 16 App Router tam yığın kaynak kodu
  - 💻 **Windows Masaüstü**: `LahmacunTube.exe` (`desktop/` .NET + WebView2 yerel masaüstü uygulaması)
  - 🤖 **Android Mobil**: `LahmacunTube.apk` (`android-app/` yerel imzalı Android uygulaması)

## Geliştirici Kurulumu (Next.js 16 Full-Stack)

```bash
npm ci
cp .env.example .env.local
npm run dev
```

## Lisans

MIT — Orijinal açık kaynak `sloptube` mimarisi üzerine inşa edilmiştir ([LICENSE](LICENSE), [NOTICE.md](NOTICE.md)).
