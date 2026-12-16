# Panduan Deploy FixHub ke Vercel (3 URL Terpisah + 1 Database PostgreSQL)

Arsitektur yang direkomendasikan agar **Pelanggan**, **Mitra Bengkel**, dan **Admin** punya URL masing-masing namun **tetap tersinkronisasi penuh**:

- **Project 1 (Pelanggan):** `https://fixhub-app.vercel.app` (`FIXHUB_PORTAL=CUSTOMER`)
- **Project 2 (Mitra):** `https://fixhub-mitra.vercel.app` (`FIXHUB_PORTAL=PARTNER`)
- **Project 3 (Admin):** `https://fixhub-admin.vercel.app` (`FIXHUB_PORTAL=ADMIN`)
- **Database:** 1 PostgreSQL bersama (Neon / Supabase)

---

## Langkah 1: Buat Database PostgreSQL Gratis (Neon / Supabase)
1. Daftar di [neon.tech](https://neon.tech) atau [supabase.com](https://supabase.com) dan buat 1 database baru.
2. Salin connection string `DATABASE_URL` (format `postgresql://...`).

## Langkah 2: Ubah Provider Prisma ke PostgreSQL
Di file `prisma/schema.prisma`, ubah baris 6 dari `sqlite` menjadi `postgresql`:
```prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}
```
Lalu push struktur tabel ke database PostgreSQL Anda dari terminal lokal:
```bash
# Set sementara DATABASE_URL PostgreSQL Anda, lalu jalankan:
npx prisma db push
```

## Langkah 3: Push Kode ke GitHub
```bash
git add .
git commit -m "Prepare FixHub for Vercel 3-portal deployment"
# Hubungkan ke repo GitHub Anda lalu:
git push -u origin main
```

## Langkah 4: Buat 3 Project di Vercel dari Repo GitHub yang Sama
Buka [vercel.com/new](https://vercel.com/new) dan import **repo GitHub yang sama** sebanyak **3 kali**:

1. **Project `fixhub-pelanggan`**
   - Environment Variables:
     - `DATABASE_URL` = *(connection string PostgreSQL Anda)*
     - `AUTH_SECRET` = *(string acak panjang yang sama di ke-3 project)*
     - `FIXHUB_PORTAL` = `CUSTOMER`
2. **Project `fixhub-mitra`**
   - Environment Variables:
     - `DATABASE_URL` = *(sama dengan di atas)*
     - `AUTH_SECRET` = *(sama dengan di atas)*
     - `FIXHUB_PORTAL` = `PARTNER`
3. **Project `fixhub-admin`**
   - Environment Variables:
     - `DATABASE_URL` = *(sama dengan di atas)*
     - `AUTH_SECRET` = *(sama dengan di atas)*
     - `ADMIN_INVITE_CODE` = *(kode rahasia registrasi admin Anda)*
     - `FIXHUB_PORTAL` = `ADMIN`

> [!TIP]
> Karena ketiga project Vercel membaca `DATABASE_URL` yang sama, setiap order dari Pelanggan langsung muncul di Mitra & Admin secara real-time, dan masing-masing sudah memiliki PWA manifest & logo sendiri!
