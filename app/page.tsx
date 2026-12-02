import Link from 'next/link'
import { CountUp } from '@/components/CountUp.tsx'
import { ProductCard } from '@/components/ProductCard.tsx'
import { query } from '@/lib/db.ts'
import { waLink } from '@/lib/format.ts'
import { listInput, listProducts, MAX_QTY } from '@/lib/shop.ts'
import { getStore } from '@/lib/store.ts'

export default async function Home() {
  const store = await getStore()
  const [{ products, total }, [n]] = await Promise.all([
    listProducts(listInput.parse({})) as Promise<{ products: any[]; total: number }>,
    query(`select (select count(*)::int from shipping_rates) as provinces,
      (select count(*)::int from variants v join products p on p.id = v.product_id where v.active and p.active and v.stock > 0) as ready`),
  ])
  const lead = products.find((p) => p.category === 'Gamis') ?? products[0]
  const shown = products.slice(0, 6)
  return (
    <>
      <section className="hero" data-art="tirai" data-pal="mawar">
        <div className="wrap hero-grid">
          <div data-dodge>
            <h1>Gamis yang jatuhnya pas.</h1>
            <p className="lead">Pilih warna dan ukuran yang stoknya ada, lihat ongkirnya, lalu bayar. Tidak perlu menunggu balasan chat.</p>
            <div className="actions">
              <Link href="/produk" className="btn primary">Lihat koleksi</Link>
              <Link href="/pesanan" className="btn">Pesanan saya</Link>
            </div>
          </div>
          {lead && <div className="hero-art"><ProductCard p={lead} sizes="(max-width: 900px) 74vw, 420px" priority /></div>}
        </div>
      </section>

      {shown.length > 0 && (
        <section data-art="sutra" data-pal="zamrud">
          <div className="wrap">
            <div className="head" data-dodge>
              <h2>Koleksi terbaru</h2>
              <Link href="/produk" className="btn">Semua {total} model</Link>
            </div>
            <ul className="sheet deck">{shown.map((p) => <li key={p.slug}><ProductCard p={p} sizes="(max-width: 900px) 74vw, 400px" /></li>)}</ul>
          </div>
        </section>
      )}

      <section data-art="bintang" data-pal="amber">
        <dl className="wrap numbers">
          <div data-dodge><dt>model dijual</dt><dd><CountUp to={total} /></dd></div>
          <div data-dodge><dt>pilihan warna dan ukuran yang stoknya ada</dt><dd><CountUp to={n.ready} /></dd></div>
          <div data-dodge><dt>provinsi dengan ongkir otomatis</dt><dd><CountUp to={n.provinces} /></dd></div>
        </dl>
      </section>

      <section data-art="sutra" data-pal="mawar">
        <div className="wrap">
          <h2 className="steps-title" data-dodge>Cara belanja</h2>
          <ol className="steps">
            <li data-dodge><h3>Pilih ukuran</h3><p>Cocokkan lingkar dada dan panjang baju di tabel ukuran. Stoknya tertulis untuk tiap warna dan ukuran.</p></li>
            <li data-dodge><h3>Isi alamat</h3><p>Masuk atau buat akun dulu. Ongkir muncul begitu provinsi dipilih.</p></li>
            <li data-dodge><h3>Bayar</h3><p>Stok disimpan {store.pay_minutes} menit selama pembayaran belum selesai.</p></li>
            <li data-dodge><h3>Pantau resi</h3><p>Semua pesanan tercatat di akunmu. Kalau ukurannya salah, ajukan tukar dari halaman pesanan.</p></li>
          </ol>
        </div>
      </section>

      {store.wa_number && (
        <section className="bulk" data-art="tirai" data-pal="zamrud">
          <div className="wrap" data-dodge>
            <h2>Pesan untuk keluarga besar atau seragam?</h2>
            <p className="lead">Lebih dari {MAX_QTY} buah per ukuran, tanya dulu stok dan waktunya lewat WhatsApp.</p>
            <a className="btn primary" href={waLink(store.wa_number, 'Halo, saya mau tanya pesanan jumlah banyak.')} target="_blank" rel="noreferrer">Tanya lewat WhatsApp</a>
          </div>
        </section>
      )}
    </>
  )
}
