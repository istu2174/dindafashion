import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="wrap page empty">
      <h1 data-dodge>Halaman tidak ada</h1>
      <p className="lead" data-dodge>Tautannya salah, atau produknya sudah tidak dijual.</p>
      <Link href="/produk" className="btn primary">Lihat koleksi</Link>
    </div>
  )
}
