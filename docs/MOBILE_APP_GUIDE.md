# Panduan Menjadikan FixHub Sebagai Aplikasi (PWA & Android APK)

FixHub sudah disiapkan dengan **PWA (Progressive Web App)** dan template **Capacitor** (`capacitor.config.ts`).

---

## Opsi 1: Langsung Install Sebagai Aplikasi (PWA) — Gratis & Tanpa Build APK
PWA memungkinkan pengguna meng-install FixHub langsung dari browser menjadi ikon aplikasi full-screen:

- **Android (Chrome):**
  1. Buka URL FixHub di Chrome.
  2. Ketuk tombol **"Install Aplikasi FixHub"** di pojok kanan bawah (atau menu `⋮` → **Add to Home screen / Install app**).
- **iPhone / iPad (Safari):**
  1. Buka URL FixHub di Safari.
  2. Ketuk tombol **Share** (`□↑`) → **Add to Home Screen**.
- **Windows / Mac (Chrome / Edge):**
  1. Klik ikon **Install** di bilah alamat browser (pojok kanan URL bar).

---

## Opsi 2: Build File `.apk` Android / Play Store dengan Capacitor

Karena FixHub memakai Next.js API Routes dan Prisma (server-side), backend harus di-host online terlebih dahulu:

1. **Siapkan Database Cloud (PostgreSQL):**
   - Buat database gratis di [Neon](https://neon.tech) atau [Supabase](https://supabase.com).
   - Ubah `provider = "sqlite"` di `prisma/schema.prisma` menjadi `provider = "postgresql"`, lalu isi `DATABASE_URL` di environment server.
2. **Deploy Next.js ke Vercel / VPS:**
   - Deploy proyek `d:\fixhub` ke Vercel dan catat URL HTTPS-nya (misalnya `https://fixhub-app.vercel.app`).
3. **Bungkus Menjadi Aplikasi Android:**
   ```bash
   npm install @capacitor/core @capacitor/cli @capacitor/android
   npx cap add android
   # Set URL server Anda di capacitor.config.ts (atau env CAPACITOR_SERVER_URL)
   npx cap sync android
   npx cap open android
   ```
   Dari Android Studio, pilih **Build → Build Bundle(s) / APK(s) → Build APK(s)**.

### Membuat 2 Aplikasi Terpisah (Pelanggan vs Mitra)
- **Aplikasi Pelanggan:** `appId: "id.fixhub.customer"`, `appName: "FixHub"`, `server.url: "https://.../login"`
- **Aplikasi Mitra Bengkel:** `appId: "id.fixhub.partner"`, `appName: "FixHub Mitra"`, `server.url: "https://.../partner/login"`
- **Admin:** Cukup diakses via web browser (`https://.../admin/login`) agar lebih aman untuk penggunaan internal.
