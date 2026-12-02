# Selaya: desain singkat

Toko online gamis dan pakaian wanita. Dibuat untuk portofolio dulu, web saja. APK ditunda.

## Yang diminta Joji

- Pembeli bayar sendiri tanpa menunggu balasan chat, ongkir otomatis, stok per ukuran dan warna.
- Keterangan stok di produk.
- Pesanan jumlah banyak diarahkan ke WhatsApp.
- Pembayaran simulasi dulu, tanpa akun payment gateway. Nomor WA tetap asli.
- Fitur awal: panduan ukuran, resi dan status, email otomatis, voucher dan harga coret, ajukan tukar atau retur.
- Wajib punya akun untuk memesan, dan pesanan langsung muncul di akun (menggantikan beli tanpa akun dan lacak pakai kode).
- Latar heatmap yang sama di semua halaman.
- Gratis, tanpa VPS.

## Di luar cakupan

APK, wishlist, ulasan, "kabari kalau stok ada lagi", payment gateway asli, API ongkir asli, pengiriman email asli.

## Pendekatan

| Pilihan | Untung rugi |
|---|---|
| Next.js + Postgres (dipakai) | Satu proyek untuk web dan API, SEO bagus. Vercel Hobby hanya untuk non-komersial, jadi cocok selama ini portofolio. |
| React + Cloudflare Workers + D1 | Gratis, tetapi CPU 10 ms per request dan SEO lebih lemah. |
| Laravel + MySQL | XAMPP sudah ada, tetapi butuh hosting PHP. |

Joji meminta stack diatur ulang setelah APK ditunda. Pilihan Next.js + Postgres adalah keputusan Claude.

## Keputusan teknis (dari Claude)

- Database lokal memakai PGlite (folder `.data`). Kalau `DATABASE_URL` diisi, aplikasi memakai Postgres biasa.
- Harga dalam rupiah bulat. Server selalu menghitung ulang harga, voucher, dan ongkir.
- Stok dipotong saat pesanan dibuat dan dikembalikan kalau pesanan batal atau kedaluwarsa. Pesanan kedaluwarsa dibersihkan saat ada request, tanpa cron.
- Maksimal 10 buah per varian. Lebih dari itu lewat WhatsApp.
- Koleksi dan keranjang terbuka tanpa akun. Checkout dan halaman pesanan butuh masuk. Pembeli hanya bisa membuka pesanannya sendiri; admin bisa melihat semua pesanan.
- Pembayaran simulasi hanya aktif kalau `PAYMENT_MODE=simulasi`.
- Email disimpan ke tabel `outbox`, tidak dikirim.
- Retur yang disetujui tidak mengubah stok otomatis. Admin menyesuaikan stok setelah barang diperiksa.

## Status pesanan

`pending` ke `paid`, `shipped`, lalu `completed`. Dari `pending` bisa ke `expired` atau `cancelled`. Dari `paid` bisa ke `cancelled`.
