import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { rupiah, STATUS, tanggal } from '@/lib/format.ts'
import { currentUser } from '@/lib/http.ts'
import { listOrders } from '@/lib/shop.ts'
import { getStore } from '@/lib/store.ts'
import { Logout } from './Logout.tsx'

export const metadata: Metadata = { title: 'Pesanan' }

export default async function Orders() {
  await getStore()
  const user = await currentUser()
  if (!user) redirect('/masuk?next=/pesanan')
  const orders = await listOrders(user.id)
  return (
    <div className="wrap page narrow">
      <div className="row-head" data-dodge><h1>Pesanan saya</h1><Logout /></div>
      {orders.length === 0 && <div className="panel" data-dodge><p>Belum ada pesanan di akun {user.name}.</p><Link href="/produk" className="btn primary after">Lihat koleksi</Link></div>}
      {orders.map((o) => (
        <Link key={o.code} href={`/pesanan/${o.token}`} className="panel order" data-dodge>
          <span className="row-head"><strong>{STATUS[o.status]}</strong><strong>{rupiah(o.total)}</strong></span>
          <span>{o.items}</span>
          <span className="muted">{o.code}, {tanggal(o.created_at)}</span>
        </Link>
      ))}
    </div>
  )
}
