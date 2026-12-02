'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useCart } from '@/lib/client.ts'

export function Nav({ store, account, admin }: { store: string; account: boolean; admin: boolean }) {
  const path = usePathname()
  const count = useCart().reduce((n, i) => n + i.qty, 0)
  const link = (href: string, label: React.ReactNode) => (
    <Link href={href} aria-current={path === href || path.startsWith(`${href}/`) ? 'page' : undefined}>{label}</Link>
  )
  return (
    <header className="nav">
      <Link href="/" className="brand">{store}</Link>
      <nav aria-label="Utama">
        {link('/produk', 'Koleksi')}
        {link('/pesanan', 'Pesanan')}
        {admin ? link('/admin', 'Admin') : !account && link('/masuk', 'Masuk')}
        {link('/keranjang', <><span className="nav-long">Keranjang</span><svg className="nav-short" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2" /></svg><span className="sr">Keranjang, isi </span><b className="badge">{count}</b></>)}
      </nav>
    </header>
  )
}
