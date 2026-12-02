'use client'
import Image from 'next/image'
import { useState } from 'react'
import { rupiah } from '@/lib/format.ts'
import { formData, Note, useData } from './AdminApp.tsx'

type NewVariant = { key: number; color: string; size: string; stock: string }
type Save = ReturnType<typeof useData>['save']

const slugify = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const chartText = (rows: any[] = []) => rows.map((r) => `${r.size}, ${r.bust}, ${r.length}`).join('\n')
const parseChart = (s: string) =>
  s.split('\n').filter((l) => l.trim()).map((l) => {
    const [size = '', bust, length] = l.split(',').map((x) => x.trim())
    return { size, bust: Number(bust), length: Number(length) }
  })

function Editor({ p, save, close }: { p: any; save: Save; close: () => void }) {
  const [kept, setKept] = useState<number[]>((p?.variants ?? []).filter((v: any) => v.active).map((v: any) => v.id))
  const [added, setAdded] = useState<NewVariant[]>(p ? [] : [{ key: 0, color: '', size: '', stock: '0' }])
  const edit = (key: number, change: Partial<NewVariant>) => setAdded(added.map((v) => (v.key === key ? { ...v, ...change } : v)))
  return (
    <form className="fields panel" data-dodge onSubmit={async (e) => {
      const f = formData(e)
      const ok = await save(p ? `admin/products/${p.id}` : 'admin/products', p ? 'PUT' : 'POST', {
        name: f.name, slug: f.slug || slugify(f.name), category: f.category, description: f.description,
        price: Number(f.price), comparePrice: f.comparePrice ? Number(f.comparePrice) : null, weightGrams: Number(f.weightGrams),
        sizeChart: parseChart(f.sizeChart), active: f.active === 'on',
        variants: [
          ...(p?.variants ?? []).filter((v: any) => kept.includes(v.id)).map((v: any) => ({ color: v.color, size: v.size, stock: v.stock })),
          ...added.map((v) => ({ color: v.color, size: v.size, stock: Number(v.stock) })),
        ],
      })
      if (ok) close()
    }}>
      <label>Nama<input name="name" required maxLength={150} defaultValue={p?.name} /></label>
      <label>Alamat halaman (kosong = otomatis)<input name="slug" maxLength={100} pattern="[a-z0-9]+(-[a-z0-9]+)*" defaultValue={p?.slug} /></label>
      <label>Jenis<input name="category" required maxLength={60} list="kinds" defaultValue={p?.category} /></label>
      <datalist id="kinds">{['Gamis', 'Abaya', 'Tunik', 'Bawahan', 'Outer'].map((k) => <option key={k} value={k} />)}</datalist>
      <label>Berat (gram)<input name="weightGrams" type="number" min={1} required defaultValue={p?.weight_grams} /></label>
      <label>Harga<input name="price" type="number" min={1} required defaultValue={p?.price} /></label>
      <label>Harga coret (opsional)<input name="comparePrice" type="number" min={1} defaultValue={p?.compare_price} /></label>
      <label className="wide">Deskripsi<textarea name="description" rows={3} maxLength={5000} defaultValue={p?.description} /></label>
      <label className="wide">Panduan ukuran, satu baris per ukuran: ukuran, lingkar dada, panjang<textarea name="sizeChart" rows={4} placeholder="M, 98, 138" defaultValue={chartText(p?.size_chart)} /></label>
      <fieldset className="wide">
        <legend>Warna dan ukuran yang dijual</legend>
        {p?.variants.map((v: any) => (
          <label key={v.id} className="check"><input type="checkbox" checked={kept.includes(v.id)} onChange={(e) => setKept(e.target.checked ? [...kept, v.id] : kept.filter((k) => k !== v.id))} />{v.color}, {v.size}</label>
        ))}
        {added.map((v) => (
          <div key={v.key} className="variant-row">
            <label>Warna<input required maxLength={60} value={v.color} onChange={(e) => edit(v.key, { color: e.target.value })} /></label>
            <label>Ukuran<input required maxLength={20} value={v.size} onChange={(e) => edit(v.key, { size: e.target.value })} /></label>
            <label>Stok awal<input type="number" min={0} required value={v.stock} onChange={(e) => edit(v.key, { stock: e.target.value })} /></label>
            <button type="button" className="text-btn" onClick={() => setAdded(added.filter((a) => a.key !== v.key))}>Hapus</button>
          </div>
        ))}
        <button type="button" className="btn" style={{ marginTop: 12 }} onClick={() => setAdded([...added, { key: Date.now(), color: added.at(-1)?.color ?? '', size: '', stock: '0' }])}>Tambah varian</button>
      </fieldset>
      <label className="check wide"><input name="active" type="checkbox" defaultChecked={p?.active ?? true} />Tampil di toko</label>
      <div className="actions wide"><button className="btn primary">Simpan produk</button><button type="button" className="btn" onClick={close}>Batal</button></div>
    </form>
  )
}

export function Products() {
  const { data, msg, save } = useData<any[]>('admin/products')
  const [open, setOpen] = useState<number | 'new' | null>(null)
  return (
    <>
      {open === 'new' ? <Editor p={null} save={save} close={() => setOpen(null)} /> : <button className="btn primary" onClick={() => setOpen('new')}>Tambah produk</button>}
      <Note text={msg} />
      <div className="admin-list" data-dodge>
        {data?.map((p) => open === p.id ? <Editor key={p.id} p={p} save={save} close={() => setOpen(null)} /> : (
          <article key={p.id} className="panel admin-item">
            <header><strong>{p.name}</strong><span>{rupiah(p.price)}</span><span className="muted">{p.category}, {p.active ? 'tampil' : 'disembunyikan'}</span><button className="btn" onClick={() => setOpen(p.id)}>Ubah<span className="sr"> {p.name}</span></button></header>
            <details>
              <summary>Stok ({p.variants.filter((v: any) => v.active).reduce((n: number, v: any) => n + v.stock, 0)})</summary>
              {p.variants.filter((v: any) => v.active).map((v: any) => (
                <form key={v.id} className="inline" onSubmit={(e) => {
                  const form = e.currentTarget
                  save(`admin/variants/${v.id}`, 'PATCH', { delta: Number(formData(e).delta) }, `Stok ${p.name} ${v.color} ${v.size} diubah.`).then((ok) => ok && form.reset())
                }}>
                  <label>{v.color}, {v.size}: {v.stock}<input name="delta" type="number" required placeholder="Tambah 5 atau kurangi -2" /></label>
                  <button className="btn">Ubah stok</button>
                </form>
              ))}
            </details>
            <details>
              <summary>Foto ({p.image_ids.length})</summary>
              <div className="thumbs">
                {p.image_ids.map((id: number, i: number) => (
                  <div key={id}>
                    <Image src={`/api/images/${id}`} alt={`${p.name} foto ${i + 1}`} width={72} height={90} />
                    <button className="text-btn" onClick={() => confirm('Hapus foto ini? Tidak bisa diurungkan.') && save(`admin/images/${id}`, 'DELETE', undefined, 'Foto dihapus.')}>Hapus<span className="sr"> foto {i + 1}</span></button>
                  </div>
                ))}
              </div>
              <label>Tambah foto (JPG, PNG, atau WebP, maksimal 2 MB)
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={async (e) => {
                  const input = e.currentTarget
                  const file = input.files?.[0]
                  if (!file) return
                  const body = new FormData()
                  body.append('file', file)
                  await save(`admin/products/${p.id}/images`, 'POST', body, 'Foto ditambahkan.')
                  input.value = ''
                }} />
              </label>
            </details>
          </article>
        ))}
      </div>
    </>
  )
}
