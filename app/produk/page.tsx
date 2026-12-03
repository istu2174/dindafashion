import type { Metadata } from 'next'
import Link from 'next/link'
import { ProductCard } from '@/components/ProductCard.tsx'
import { query } from '@/lib/db.ts'
import { listInput, listProducts } from '@/lib/shop.ts'
import { getStore } from '@/lib/store.ts'

export const metadata: Metadata = { title: 'Koleksi' }

export default async function Catalog({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await getStore()
  const raw = Object.fromEntries(Object.entries(await searchParams).filter(([, v]) => typeof v === 'string' && v !== '')) as Record<string, string>
  const parsed = listInput.safeParse(raw)
  const f = parsed.success ? parsed.data : listInput.parse({})
  const [{ products, total, perPage }, options] = await Promise.all([
    listProducts(f),
    query('select distinct p.category, v.color, v.size from variants v join products p on p.id = v.product_id where v.active and p.active'),
  ])
  const pick = (k: string) => [...new Set(options.map((o) => o[k] as string))].sort()
  const pages = Math.ceil(total / perPage)
  const pageHref = (page: number) => `/produk?${new URLSearchParams({ ...raw, page: String(page) })}`
  const select = (name: 'category' | 'color' | 'size', label: string) => (
    <label>{label}
      <select name={name} defaultValue={f[name] ?? ''}>
        <option value="">Semua</option>
        {pick(name).map((o) => <option key={o}>{o}</option>)}
      </select>
    </label>
  )
  return (
    <div className="wrap page">
      <div className="row-head catalog-head">
        <h1>Koleksi</h1>
        <p role="status">{total ? `${total} model` : 'Tidak ada yang cocok.'} {Object.keys(raw).length > 0 && <Link href="/produk">Hapus filter</Link>}</p>
      </div>
      <form className="filters" key={JSON.stringify(raw)}>
        <label className="grow">Cari<input type="search" name="q" defaultValue={f.q} placeholder="Nama produk" /></label>
        {select('category', 'Jenis')}
        {select('color', 'Warna')}
        {select('size', 'Ukuran')}
        <label>Urutkan
          <select name="sort" defaultValue={f.sort}>
            <option value="new">Terbaru</option>
            <option value="cheap">Termurah</option>
            <option value="expensive">Termahal</option>
          </select>
        </label>
        <button className="btn primary">Terapkan</button>
      </form>
      {products.length > 0 && <div className="wall"><ul className="sheet">{products.map((p: any) => <li key={p.slug}><ProductCard p={p} /></li>)}</ul></div>}
      {pages > 1 && (
        <nav className="pager" aria-label="Halaman">
          {f.page > 1 && <Link className="btn" href={pageHref(f.page - 1)}>Sebelumnya</Link>}
          <span>Halaman {f.page} dari {pages}</span>
          {f.page < pages && <Link className="btn" href={pageHref(f.page + 1)}>Berikutnya</Link>}
        </nav>
      )}
    </div>
  )
}
