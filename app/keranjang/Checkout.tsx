'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { ProductArt } from '@/components/ProductArt.tsx'
import { api, ApiError, setCart, useCart, uuid } from '@/lib/client.ts'
import { rupiah } from '@/lib/format.ts'

type Quote = { subtotal: number; discount: number; shipping: number; eta: string | null; total: number }
const FIELDS: [string, string, React.InputHTMLAttributes<HTMLInputElement>][] = [
  ['name', 'Nama penerima', { autoComplete: 'name' }],
  ['phone', 'Nomor HP', { type: 'tel', autoComplete: 'tel', placeholder: '08...' }],
  ['address', 'Alamat lengkap', { autoComplete: 'street-address' }],
  ['city', 'Kota atau kabupaten', { autoComplete: 'address-level2' }],
  ['postalCode', 'Kode pos', { inputMode: 'numeric', autoComplete: 'postal-code', maxLength: 5 }],
]

export function Checkout({ provinces, user, max, payMinutes }: { provinces: string[]; user: { name: string; email: string } | null; max: number; payMinutes: number }) {
  const router = useRouter()
  const cart = useCart()
  const [province, setProvince] = useState('')
  const [draft, setDraft] = useState('')
  const [voucher, setVoucher] = useState('')
  const [quote, setQuote] = useState<Quote | null>(null)
  const [quoteError, setQuoteError] = useState('')
  const [error, setError] = useState<{ message: string; field?: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const key = useRef({ payload: '', id: '' })
  const lines = JSON.stringify(cart.map(({ variantId, qty }) => ({ variantId, qty })))

  useEffect(() => {
    if (lines === '[]') return
    let stale = false
    setQuote(null)
    setQuoteError('')
    api<Quote>('quote', 'POST', { items: JSON.parse(lines), voucher: voucher || undefined, province: province || undefined })
      .then((q) => { if (!stale) setQuote(q) })
      .catch((e) => { if (!stale) setQuoteError(e.message) })
    return () => { stale = true }
  }, [lines, voucher, province, attempt])

  const change = (variantId: number, qty: number) =>
    setCart(qty < 1 ? cart.filter((i) => i.variantId !== variantId) : cart.map((i) => (i.variantId === variantId ? { ...i, qty } : i)))

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!user || !quote || busy) return
    const data = { ...Object.fromEntries(new FormData(e.currentTarget)), items: JSON.parse(lines), voucher: voucher || undefined, expectedTotal: quote.total }
    const payload = JSON.stringify(data)
    // The same content keeps the same key, so a retry after a lost reply does not order twice.
    if (key.current.payload !== payload) key.current = { payload, id: uuid() }
    setBusy(true)
    setError(null)
    try {
      const { token } = await api('orders', 'POST', { ...data, checkoutKey: key.current.id })
      router.push(`/pesanan/${token}`)
      setCart([])
    } catch (err) {
      const { message, field } = err as ApiError
      setError({ message, field })
      setBusy(false)
      const el = field && document.getElementById(`f-${field}`)
      if (el) el.focus()
      else setAttempt((n) => n + 1)
    }
  }

  if (!cart.length)
    return (
      <div className="wrap page empty">
        <h1 data-dodge>{busy ? 'Membuka pesanan...' : 'Keranjang kosong'}</h1>
        {!busy && <>
          <p className="lead" data-dodge>Pilih warna dan ukuran dari koleksi, nanti muncul di sini.</p>
          <Link href="/produk" className="btn primary">Lihat koleksi</Link>
        </>}
      </div>
    )

  const fieldError = (name: string) => (error?.field === name ? error.message : '')
  return (
    <div className="wrap page">
      <h1 data-dodge>Keranjang</h1>
      <form className="checkout" onSubmit={submit}>
        <div>
          <ul className="lines panel" data-dodge>
            {cart.map((i) => (
              <li key={i.variantId}>
                <Link href={`/produk/${i.slug}`}><ProductArt imageId={i.imageId} name={i.name} category={i.category} color={i.color} sizes="90px" /></Link>
                <div>
                  <strong>{i.name}</strong>
                  <p className="muted">{i.color}, {i.size}</p>
                  <p>{rupiah(i.price)}</p>
                </div>
                <div className="line-end">
                  <div className="qty" role="group" aria-label={`Jumlah ${i.name} ${i.color} ${i.size}`}>
                    <button type="button" aria-label="Kurangi" disabled={i.qty <= 1} onClick={() => change(i.variantId, i.qty - 1)}>−</button>
                    <output>{i.qty}</output>
                    <button type="button" aria-label="Tambah" disabled={i.qty >= max} onClick={() => change(i.variantId, i.qty + 1)}>+</button>
                  </div>
                  <button type="button" className="text-btn" onClick={() => change(i.variantId, 0)}>Hapus<span className="sr"> {i.name} {i.color} {i.size}</span></button>
                </div>
              </li>
            ))}
          </ul>

          {user ? <div className="panel" data-dodge>
            <h2>Kirim ke mana?</h2>
            <div className="fields">
              {FIELDS.map(([name, label, attrs]) => (
                <label key={name} className={name === 'address' ? 'wide' : ''}>{label}
                  <input id={`f-${name}`} name={name} required {...attrs}
                    defaultValue={name === 'name' ? user.name : undefined}
                    aria-invalid={!!fieldError(name)} aria-describedby={fieldError(name) ? `e-${name}` : undefined} />
                  {fieldError(name) && <span id={`e-${name}`} className="error">{fieldError(name)}</span>}
                </label>
              ))}
              <label>Provinsi
                <select id="f-province" name="province" required value={province} onChange={(e) => setProvince(e.target.value)}>
                  <option value="">Pilih provinsi</option>
                  {provinces.map((p) => <option key={p}>{p}</option>)}
                </select>
              </label>
              <label className="wide">Catatan (opsional)<input id="f-note" name="note" maxLength={300} /></label>
            </div>
            <p className="muted after">Pesanan ini masuk ke akun {user.email}.</p>
          </div> : <div className="panel" data-dodge>
            <h2>Masuk dulu untuk memesan</h2>
            <p>Pesanan dan resinya langsung tercatat di akunmu. Isi keranjang tetap tersimpan.</p>
            <div className="actions after">
              <Link href="/masuk?baru=1&next=/keranjang" className="btn primary">Buat akun</Link>
              <Link href="/masuk?next=/keranjang" className="btn">Masuk</Link>
            </div>
          </div>}
        </div>

        <aside className="summary" data-dodge aria-label="Ringkasan">
          <div className="voucher">
            <label htmlFor="voucher">Voucher</label>
            <input id="voucher" value={draft} maxLength={30} autoCapitalize="characters" onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); setVoucher(draft.trim()) } }} />
            <button type="button" className="btn" onClick={() => setVoucher(draft.trim())}>Pakai</button>
          </div>
          {quoteError && <p role="alert" className="error">{quoteError} {voucher && <button type="button" className="text-btn" onClick={() => { setVoucher(''); setDraft('') }}>Lepas voucher</button>}</p>}
          <dl aria-live="polite" aria-busy={!quote && !quoteError}>
            <div><dt>Subtotal</dt><dd>{quote ? rupiah(quote.subtotal) : '...'}</dd></div>
            {!!quote?.discount && <div><dt>Diskon</dt><dd>-{rupiah(quote.discount)}</dd></div>}
            <div><dt>Ongkir {quote?.eta && <small>({quote.eta})</small>}</dt><dd>{!user ? 'Setelah masuk' : !province ? 'Pilih provinsi' : quote ? rupiah(quote.shipping) : '...'}</dd></div>
            <div className="total"><dt>Total</dt><dd>{quote ? rupiah(quote.total) : '...'}</dd></div>
          </dl>
          {user && <button className="btn primary full" disabled={!quote || busy}>{busy ? 'Membuat pesanan...' : 'Buat pesanan'}</button>}
          {error && !FIELDS.some(([n]) => n === error.field) && <p role="alert" className="error">{error.message}</p>}
          <p className="muted">Stok disimpan {payMinutes} menit setelah pesanan dibuat.</p>
        </aside>
      </form>
    </div>
  )
}
