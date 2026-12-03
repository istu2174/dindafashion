# DINDA FASHION

Toko online gamis dan pakaian wanita. Proyek portofolio dengan pembayaran simulasi, ongkir contoh, dan email yang hanya dicatat.

Next.js 16, TypeScript, dan Postgres. Di laptop memakai PGlite, jadi tidak perlu memasang Postgres.

## Menjalankan

1. Salin `.env.example` menjadi `.env.local`, lalu isi `ADMIN_EMAIL` dan `ADMIN_PASSWORD`.
2. `npm install`
3. `npm run db:setup` membuat tabel, data contoh, dan akun admin. Matikan `npm run dev` dulu, karena PGlite hanya bisa dibuka satu proses.
4. `npm run dev`, lalu buka http://localhost:3000. Pembeli harus punya akun untuk memesan. Akun admin masuk lewat `/masuk`, panelnya di `/admin`.

Nomor WhatsApp diisi di admin, tab Pengaturan. Selama kosong, tombol WhatsApp tidak tampil. Produk memakai baju 3D sampai fotonya diunggah di tab Produk. Tanpa WebGL atau di perangkat yang lambat, gambar SVG menggantikannya.

Cek kode dengan `npm run typecheck` dan `npm test`.

## Online

Jalan di Vercel dengan Postgres dari Neon, keduanya di Singapura. Variabel yang diisi di Vercel: `DATABASE_URL`, `PAYMENT_MODE=simulasi`, dan `APP_URL`. Buat tabelnya sekali dari laptop dengan `npm run db:setup`, memakai `DATABASE_URL` yang sama.

## Isi folder

- `db/schema.sql`: tabel database
- `lib/shop.ts`: harga, stok, checkout, dan status pesanan
- `lib/auth.ts`: akun dan sesi
- `app`: halaman toko, akun, dan admin
- `components`: rak baju 3D (`rack.ts`, three.js), gambar cadangan, kartu produk, menu
- `scripts/drape.ts`: membuat model baju di `public/models` dengan simulasi kain. Jalankan ulang setelah mengubah polanya: `node scripts/drape.ts`
- `scripts/motif.ts`: membuat motif geometris latar dan lengkung relung (`public/motif-*.svg`, `public/arch.svg`) serta ikon tab
- `app/api`: endpoint toko dan `app/api/admin` untuk admin
- `docs/superpowers/specs`: desain dan alasannya
