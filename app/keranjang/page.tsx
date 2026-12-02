import type { Metadata } from 'next'
import { query } from '@/lib/db.ts'
import { currentUser } from '@/lib/http.ts'
import { MAX_QTY } from '@/lib/shop.ts'
import { getStore } from '@/lib/store.ts'
import { Checkout } from './Checkout.tsx'

export const metadata: Metadata = { title: 'Keranjang' }

export default async function CartPage() {
  const store = await getStore()
  const [provinces, user] = await Promise.all([query('select province from shipping_rates order by province'), currentUser()])
  return <Checkout provinces={provinces.map((p) => p.province)} user={user && { name: user.name, email: user.email }} max={MAX_QTY} payMinutes={store.pay_minutes} />
}
