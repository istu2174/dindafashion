'use client'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { ProductArt } from '@/components/ProductArt.tsx'
import { addToCart } from '@/lib/client.ts'
import { colorHex, rupiah } from '@/lib/format.ts'

export function Buy({ p, max }: { p: any; max: number }) {
  const router = useRouter()
  const variants: any[] = p.variants
  const colors = [...new Set(variants.map((v) => v.color as string))]
  const [color, setColor] = useState<string>((variants.find((v) => v.stock > 0) ?? variants[0])?.color ?? '')
  const [size, setSize] = useState('')
  const [qty, setQty] = useState(1)
  const [image, setImage] = useState<number | null>(p.imageIds[0] ?? null)
  const [msg, setMsg] = useState('')
  const [added, setAdded] = useState(false)
  const sizes = variants.filter((v) => v.color === color)
  const chosen = sizes.find((v) => v.size === size)
  const limit = Math.min(max, chosen?.stock ?? max)
  const soldOut = variants.every((v) => v.stock <= 0)
  const say = (text: string, ok = false) => { setMsg(text); setAdded(ok) }

  const add = (go: boolean) => {
    if (!chosen || chosen.stock <= 0) return say('Pilih ukuran dulu.')
    addToCart({ variantId: chosen.id, qty: Math.min(qty, limit), slug: p.slug, name: p.name, category: p.category, color, size, price: p.price, imageId: p.imageIds[0] ?? null }, limit)
    if (go) router.push('/keranjang')
    else say(`${p.name} ${color} ${size} masuk keranjang.`, true)
  }

  return (
    <div className="wrap page product">
      <div className="product-art"><div className="stick">
        <ProductArt imageId={image} name={p.name} category={p.category} color={color} sizes="(max-width: 900px) 92vw, 560px" priority />
        {!image && <p className="spin-hint">Geser bajunya untuk lihat sisi belakang.</p>}
        {p.imageIds.length > 1 && (
          <div className="thumbs">
            {p.imageIds.map((id: number, i: number) => (
              <button key={id} type="button" aria-pressed={id === image} onClick={() => setImage(id)}>
                <Image src={`/api/images/${id}`} alt={`Foto ${i + 1}`} width={72} height={90} />
              </button>
            ))}
          </div>
        )}
      </div></div>
      <div className="product-info panel" data-dodge>
        <p className="tag">{p.category}</p>
        <h1>{p.name}</h1>
        <p className="price big">{rupiah(p.price)} {p.compare_price && <s><span className="sr">harga awal </span>{rupiah(p.compare_price)}</s>}</p>

        <fieldset>
          <legend>Warna: {color}</legend>
          <div className="choices">
            {colors.map((c) => (
              <label key={c} className="choice">
                <input type="radio" name="color" checked={c === color} onChange={() => { setColor(c); setSize(''); setQty(1); say('') }} />
                <span><i style={{ background: colorHex(c) }} />{c}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Ukuran</legend>
          <div className="choices">
            {sizes.map((v) => (
              <label key={v.id} className="choice">
                <input type="radio" name="size" checked={v.size === size} disabled={v.stock <= 0} onChange={() => { setSize(v.size); setQty(1); say('') }} />
                <span>{v.size}<small>{v.stockLabel}</small></span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="buy-row">
          <div className="qty" role="group" aria-label="Jumlah">
            <button type="button" aria-label="Kurangi" disabled={qty <= 1} onClick={() => setQty(qty - 1)}>−</button>
            <output>{qty}</output>
            <button type="button" aria-label="Tambah" disabled={qty >= limit} onClick={() => setQty(qty + 1)}>+</button>
          </div>
          <button type="button" className="btn" disabled={soldOut} onClick={() => add(false)}>Masukkan keranjang</button>
          <button type="button" className="btn primary" disabled={soldOut} onClick={() => add(true)}>Beli sekarang</button>
        </div>
        <p role="status" className="msg">{soldOut ? 'Semua ukuran habis.' : msg} {added && <Link href="/keranjang">Lihat keranjang</Link>}</p>
        <p className="muted">Maksimal {max} buah per ukuran. {p.waLink && <a href={p.waLink} target="_blank" rel="noreferrer">Pesan lebih banyak lewat WhatsApp</a>}</p>

        {p.description && <p className="desc">{p.description}</p>}
        {p.size_chart.length > 0 && (
          <div className="table-box">
            <table>
              <caption>Panduan ukuran (cm)</caption>
              <thead><tr><th scope="col">Ukuran</th><th scope="col">Lingkar dada</th><th scope="col">Panjang</th></tr></thead>
              <tbody>{p.size_chart.map((r: any) => <tr key={r.size} className={r.size === size ? 'on' : ''}><th scope="row">{r.size}</th><td>{r.bust}</td><td>{r.length}</td></tr>)}</tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
