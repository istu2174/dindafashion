import Link from 'next/link'
import { colorHex, rupiah } from '@/lib/format.ts'
import { ProductArt } from './ProductArt.tsx'

type Variant = { color: string; size: string; stock: number }

export function ProductCard({ p, sizes = '(max-width: 900px) 50vw, 400px', priority }: { p: any; sizes?: string; priority?: boolean }) {
  const variants: Variant[] = p.variants ?? []
  const colors = [...new Set(variants.map((v) => v.color))]
  const ready = new Map<string, boolean>()
  for (const v of variants) ready.set(v.size, ready.get(v.size) || v.stock > 0)
  return (
    <Link href={`/produk/${p.slug}`} className="card">
      <ProductArt imageId={p.image_id} name={p.name} category={p.category} color={p.color} sizes={sizes} priority={priority} />
      <span className="card-text" data-dodge>
        <strong className="card-name">{p.name}</strong>
        <span className="price">{rupiah(p.price)} {p.compare_price && <s><span className="sr">harga awal </span>{rupiah(p.compare_price)}</s>}</span>
        <span className="card-row">
          <span className="sizes">{[...ready].map(([size, ok]) => ok ? <span key={size}>{size}</span> : <s key={size}>{size}<span className="sr"> habis</span></s>)}</span>
          <span className="dots"><span className="sr">Warna {colors.join(', ')}</span>{colors.map((c) => <i key={c} style={{ background: colorHex(c) }} />)}</span>
        </span>
        <span className="stock">{p.stockLabel}</span>
      </span>
    </Link>
  )
}
