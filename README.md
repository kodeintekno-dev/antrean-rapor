# Antrean Pengambilan Rapor

Website registrasi wali siswa untuk pengambilan rapor, dengan antrean realtime per kelas
(urutan dari yang awal datang), tanda tangan digital, panel wali kelas, dan rekap laporan.

Stack: Next.js (App Router, TypeScript, Tailwind CSS) + Prisma + PostgreSQL (Neon).
Realtime memakai polling 2–3 detik, aman untuk serverless Vercel.

## Fitur

- **Registrasi wali** (`/`): pilih kelas → pilih nama siswa (yang belum registrasi) →
  isi nama wali → tanda tangan digital → submit. Muncul nomor antrean per kelas dan
  statusnya update otomatis (Menunggu / Dipanggil / Selesai / Dilewati).
- **Tampilan umum antrean** (`/antrean`): per kelas, nomor yang sedang dipanggil tampil
  besar, berikutnya siapa, daftar menunggu urut kedatangan. Cocok untuk layar/TV dan HP wali.
- **Admin** (`/admin`, login): buat/edit/hapus kelas, tambah siswa satu-satu atau bulk
  (tempel daftar, 1 siswa per baris; duplikat dilewati), hapus siswa, reset antrean per
  kelas (daftar siswa tetap, untuk semester berikutnya).
- **Panel wali kelas** (`/admin/kelas/<id>/wali-kelas`, login): tombol Next/Panggil
  Berikutnya, Selesai, Skip/Lewati, dan Panggil Ulang untuk yang dilewati.
- **Rekap** (`/admin/rekap`, login): semua kelas atau per kelas — nomor antrean, siswa,
  nama wali, jam registrasi, jam selesai, status, gambar tanda tangan, siswa belum hadir.
  Bisa unduh CSV dan cetak.

## Deploy ke Vercel + Neon

1. **Buat database Neon**: daftar di [neon.tech](https://neon.tech), buat project,
   salin connection string PostgreSQL-nya. Atau pakai integrasi Neon dari marketplace
   Vercel (Storage → Neon) agar `DATABASE_URL` terisi otomatis.
2. **Push kode ini ke GitHub** (repo baru), lalu di [vercel.com](https://vercel.com)
   pilih **Add New → Project** dan import repo tersebut. Framework terdeteksi otomatis
   sebagai Next.js; build command bawaan sudah menjalankan `prisma generate`.
3. **Isi Environment Variables** di Vercel (Settings → Environment Variables):
   - `DATABASE_URL` — connection string Neon **pooled** (host berisi `-pooler`, dengan `?sslmode=require&connection_limit=1`)
   - `DIRECT_URL` — connection string Neon tanpa pooler (dipakai `prisma db push`; boleh sama dengan `DATABASE_URL`)
   - `ADMIN_USERNAME` — username login admin, mis. `admin`
   - `ADMIN_PASSWORD` — password admin yang kuat
   - `SESSION_SECRET` — string acak panjang, mis. hasil `openssl rand -base64 32`
4. **Region function**: `vercel.json` sudah mengunci region function ke `sin1` (Singapura),
   sejajar dengan endpoint Neon `ap-southeast-1`. Tanpa ini function jalan di `iad1`
   (Washington DC) dan setiap query ke database menempuh ~250 ms ekstra — ini penyebab
   utama aplikasi terasa lambat walau query-nya sendiri cepat.
5. **Deploy**. Setelah deploy pertama, buat tabel database dengan menjalankan sekali
   dari komputer lokal (dengan `DATABASE_URL` Neon yang sama di file `.env` lokal):

   ```bash
   npm install
   npx prisma migrate deploy
   ```

   Ulangi `npx prisma migrate deploy` setiap ada migrasi baru.
6. **Cegah cold start (opsional, penting saat hari-H)**: database Neon free auto-suspend
   setelah 5 menit idle, dan request pertama sesudahnya butuh ~1–1,5 detik untuk membangunkan
   compute. Daftarkan pinger gratis (UptimeRobot / cron-job.org) ke
   `https://<domain-anda>/api/public/ping` setiap 3–4 menit **hanya selama hari acara**.
   Vercel Cron di Hobby hanya boleh sekali sehari, jadi pakai layanan luar.

   > **Peringatan kuota Neon free.** Free plan hanya memberi **100 CU-hours/bulan** dan
   > compute minimum 0.25 CU, jadi compute bisa menyala maksimal **400 jam/bulan**
   > (≈13 jam/hari). Pinger 24/7 memaksa compute menyala 720 jam → **180 CU-hours**,
   > hampir 2× kuota. Bila kuota habis, compute di-suspend **permanen sampai periode
   > tagihan berikutnya**: database tidak bangun walau ada koneksi masuk, dan aplikasi
   > error sampai bulan depan (data tidak hilang). Jadi jangan biarkan pinger menyala
   > terus — cukup aktifkan beberapa jam di hari acara lalu matikan.
   >
   > Sebenarnya pinger sering tidak perlu: halaman `/antrean` sudah polling tiap 5 detik,
   > jadi membuka layar antrean 10 menit sebelum acara sudah cukup memanaskan compute.
7. Buka URL Vercel-nya, login di `/admin`, buat kelas dan isi siswa. Bagikan link utama
   (`/`) ke wali siswa dan tampilkan `/antrean` di layar ruang tunggu.

## Menjalankan lokal

```bash
cp .env.example .env   # isi DATABASE_URL, DIRECT_URL, ADMIN_USERNAME, ADMIN_PASSWORD, SESSION_SECRET
npm install
npx prisma migrate dev
npm run dev
```

Buka http://localhost:3000

## Cara pakai

- **Admin**: login → buat kelas → klik kelas → tempel daftar siswa (1 nama per baris) →
  Tambahkan Siswa. Bagikan link registrasi ke wali. Selesai acara: buka Rekap, unduh CSV
  / cetak. Semester berikutnya: Reset Antrean per kelas, daftar siswa bisa dipakai lagi
  (edit seperlunya).
- **Wali kelas**: login (akun admin yang sama) → Panel Wali Kelas pada kelasnya →
  Next untuk memanggil berikutnya, Selesai bila rapor sudah diserahkan, Skip bila wali
  tidak ada di tempat (bisa Panggil Ulang nanti).
- **Wali siswa**: buka link utama di HP → pilih kelas & nama anak → nama wali →
  tanda tangan → submit → simpan nomor antrean, tunggu dipanggil. Status di HP dan di
  layar antrean update otomatis.

## Catatan

- Satu siswa hanya bisa registrasi satu kali (dicegah di server); nama yang sudah
  registrasi hilang dari pilihan.
- Nomor antrean unik per kelas dan urut kedatangan.
- Tanda tangan tersimpan sebagai gambar PNG di database, hanya tampil di rekap admin,
  tidak di tampilan publik.
- Ganti `ADMIN_PASSWORD` dan `SESSION_SECRET` dari nilai contoh sebelum dipakai.
