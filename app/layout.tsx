import type { Metadata, Viewport } from 'next'
import { Archivo, Hanken_Grotesk } from 'next/font/google'
import Link from 'next/link'
import { Backdrop } from '@/components/Backdrop.tsx'
import { Nav } from '@/components/Nav.tsx'
import { Rack } from '@/components/Rack.tsx'
import { waLink } from '@/lib/format.ts'
import { currentUser } from '@/lib/http.ts'
import { getStore } from '@/lib/store.ts'
import './globals.css'

const display = Archivo({ subsets: ['latin'], axes: ['wdth'], variable: '--font-display' })
const body = Hanken_Grotesk({ subsets: ['latin'], variable: '--font-body' })

export const viewport: Viewport = { themeColor: '#1b1b1b' }

export async function generateMetadata(): Promise<Metadata> {
  const { store_name } = await getStore()
  return {
    title: { default: `${store_name}: gamis dan pakaian wanita`, template: `%s | ${store_name}` },
    description: 'Gamis, abaya, dan tunik dengan stok per ukuran yang jelas, ongkir otomatis, dan bayar langsung.',
  }
}

export default async function Layout({ children }: { children: React.ReactNode }) {
  const [store, user] = await Promise.all([getStore(), currentUser()])
  return (
    <html lang="id" className={`${display.variable} ${body.variable}`}>
      <body>
        <Backdrop />
        <Rack />
        <a href="#isi" className="skip">Langsung ke isi</a>
        <Nav store={store.store_name} account={!!user} admin={user?.role === 'admin'} />
        <main id="isi" tabIndex={-1}>{children}</main>
        <footer className="foot">
          <div className="wrap" data-dodge>
            <strong className="brand">{store.store_name}</strong>
            <nav aria-label="Footer">
              <Link href="/produk">Koleksi</Link>
              <Link href="/pesanan">Pesanan saya</Link>
              {store.wa_number && <a href={waLink(store.wa_number, 'Halo, saya mau tanya.')} target="_blank" rel="noreferrer">WhatsApp</a>}
            </nav>
            <p>Proyek portofolio. Pembayaran di sini simulasi dan barang tidak dikirim.</p>
          </div>
        </footer>
      </body>
    </html>
  )
}
