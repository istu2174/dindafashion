'use client'
import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { api } from '@/lib/client.ts'
import { RETURN_STATUS, rupiah, STATUS, tanggal } from '@/lib/format.ts'
import { Products } from './Products.tsx'

export function useData<T>(path: string) {
  const [data, setData] = useState<T | null>(null)
  const [msg, setMsg] = useState('')
  const load = useCallback(() => api<T>(path).then(setData).catch((e) => setMsg(e.message)), [path])
  useEffect(() => { load() }, [load])
  /** Saves, reports the outcome and reloads. Returns whether it worked. */
  const save = async (to: string, method: string, body?: unknown, done = 'Tersimpan.') => {
    setMsg('Menyimpan...')
    try {
      await api(to, method, body)
      await load()
      setMsg(done)
      return true
    } catch (e: any) {
      setMsg(e.message)
      return false
    }
  }
  return { data, msg, save }
}

export const formData = (e: React.FormEvent<HTMLFormElement>) => {
  e.preventDefault()
  return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
}
export const Note = ({ text }: { text: string }) => <p role="status" className="msg" data-dodge>{text}</p>

function Orders() {
  const [status, setStatus] = useState('')
  const { data, msg, save } = useData<any[]>(`admin/orders${status && `?status=${status}`}`)
  return (
    <>
      <div className="inline panel" data-dodge>
        <label>Status
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Semua</option>
            {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
      </div>
      <Note text={msg} />
      {data?.length === 0 && <p className="loose" data-dodge>Belum ada pesanan.</p>}
      <div className="admin-list" data-dodge>
        {data?.map((o) => (
          <article key={o.id} className="panel admin-item">
            <header><strong>{o.code}</strong><span>{STATUS[o.status]}</span><span>{rupiah(o.total)}</span><span className="muted">{o.name}, {o.phone}, {o.city}</span><span className="muted">{tanggal(o.created_at)}</span></header>
            <Link href={`/pesanan/${o.token}`}>Lihat isi dan alamat</Link>
            {o.resi && <p>{o.courier}, {o.resi}</p>}
            {o.status === 'paid' && (
              <form className="inline" onSubmit={(e) => save(`admin/orders/${o.id}`, 'PATCH', { action: 'ship', ...formData(e) }, `${o.code} dikirim.`)}>
                <label>Kurir<input name="courier" required maxLength={50} /></label>
                <label>Nomor resi<input name="resi" required maxLength={50} /></label>
                <button className="btn primary">Tandai dikirim</button>
              </form>
            )}
            {['pending', 'paid'].includes(o.status) && (
              <button className="text-btn" style={{ justifySelf: 'start' }} onClick={() => confirm(`Batalkan ${o.code}? Stoknya dikembalikan dan ini tidak bisa diurungkan.`) && save(`admin/orders/${o.id}`, 'PATCH', { action: 'cancel' }, `${o.code} dibatalkan.`)}>Batalkan pesanan</button>
            )}
          </article>
        ))}
      </div>
    </>
  )
}

function Returns() {
  const { data, msg, save } = useData<any[]>('admin/returns')
  return (
    <>
      <Note text={msg} />
      {data?.length === 0 && <p className="loose" data-dodge>Belum ada pengajuan.</p>}
      <div className="admin-list" data-dodge>
        {data?.map((r) => (
          <article key={r.id} className="panel admin-item">
            <header><strong>{r.code}</strong><span>{r.kind === 'exchange' ? 'Tukar ukuran' : 'Retur'}</span><span>{RETURN_STATUS[r.status]}</span><span className="muted">{r.name}, {r.phone}</span></header>
            <p>{r.reason}</p>
            <Link href={`/pesanan/${r.token}`}>Lihat pesanan</Link>
            <form className="inline" onSubmit={(e) => save(`admin/returns/${r.id}`, 'PATCH', formData(e))}>
              <label>Keputusan
                <select name="status" defaultValue={r.status === 'requested' ? 'approved' : r.status}>
                  <option value="approved">Setujui</option><option value="rejected">Tolak</option><option value="done">Selesai</option>
                </select>
              </label>
              <label>Catatan untuk pembeli<input name="adminNote" defaultValue={r.admin_note} maxLength={500} /></label>
              <button className="btn primary">Simpan</button>
            </form>
          </article>
        ))}
      </div>
      <p className="loose" data-dodge>Stok tidak berubah otomatis. Sesuaikan di tab Produk setelah barang diperiksa.</p>
    </>
  )
}

function Vouchers() {
  const { data, msg, save } = useData<any[]>('admin/vouchers')
  const [edit, setEdit] = useState<any>(null)
  const num = (s: string) => (s === '' ? null : Number(s))
  return (
    <>
      <form key={edit?.code ?? 'new'} className="fields panel" data-dodge onSubmit={async (e) => {
        const f = formData(e)
        // The date field is a day in WIB, valid until that day ends.
        const ok = await save('admin/vouchers', 'PUT', {
          code: f.code, kind: f.kind, value: Number(f.value), maxDiscount: num(f.maxDiscount), minSubtotal: Number(f.minSubtotal || 0),
          quota: Number(f.quota), expiresAt: f.expires ? `${f.expires}T23:59:59+07:00` : null, active: f.active === 'on',
        })
        if (ok) setEdit(null)
      }}>
        <label>Kode<input name="code" required defaultValue={edit?.code} readOnly={!!edit} pattern="[A-Za-z0-9]{3,30}" /></label>
        <label>Jenis<select name="kind" defaultValue={edit?.kind}><option value="percent">Persen</option><option value="fixed">Rupiah</option></select></label>
        <label>Nilai<input name="value" type="number" min={1} required defaultValue={edit?.value} /></label>
        <label>Maksimal diskon (opsional)<input name="maxDiscount" type="number" min={1} defaultValue={edit?.max_discount} /></label>
        <label>Minimal belanja<input name="minSubtotal" type="number" min={0} defaultValue={edit?.min_subtotal ?? 0} /></label>
        <label>Kuota<input name="quota" type="number" min={0} required defaultValue={edit?.quota} /></label>
        <label>Berlaku sampai (opsional)<input name="expires" type="date" defaultValue={edit?.expires_at ? new Date(edit.expires_at).toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' }) : ''} /></label>
        <label className="check"><input name="active" type="checkbox" defaultChecked={edit?.active ?? true} />Aktif</label>
        <div className="actions wide"><button className="btn primary">Simpan voucher</button>{edit && <button type="button" className="btn" onClick={() => setEdit(null)}>Batal</button>}</div>
      </form>
      <Note text={msg} />
      <ul className="rows panel" data-dodge>
        {data?.map((v) => (
          <li key={v.code}><div><strong>{v.code}</strong><span>{v.kind === 'percent' ? `${v.value}%` : rupiah(v.value)}</span><span>Terpakai {v.used} dari {v.quota}</span><span>{v.active ? 'Aktif' : 'Nonaktif'}</span><button className="text-btn" onClick={() => setEdit(v)}>Ubah<span className="sr"> {v.code}</span></button></div></li>
        ))}
      </ul>
    </>
  )
}

function Settings() {
  const { data, msg, save } = useData<any>('store')
  if (!data) return <Note text={msg || 'Memuat...'} />
  return (
    <>
      <form className="fields panel" data-dodge onSubmit={(e) => {
        const f = formData(e)
        save('admin/settings', 'PUT', { storeName: f.storeName, waNumber: f.waNumber, payMinutes: Number(f.payMinutes) })
      }}>
        <label>Nama toko<input name="storeName" required maxLength={60} defaultValue={data.store_name} /></label>
        <label>Nomor WhatsApp (terlihat pengunjung)<input name="waNumber" type="tel" placeholder="08..." defaultValue={data.wa_number} /></label>
        <label>Batas waktu bayar (menit)<input name="payMinutes" type="number" min={5} max={1440} required defaultValue={data.pay_minutes} /></label>
        <button className="btn primary">Simpan</button>
      </form>
      <Note text={msg} />
      <h2 className="sub" data-dodge>Ongkir per kg</h2>
      <form className="inline panel" data-dodge onSubmit={(e) => {
        const f = formData(e)
        save('admin/shipping', 'PUT', { province: f.province, perKg: Number(f.perKg), eta: f.eta })
      }}>
        <label>Provinsi<input name="province" list="provinces" required maxLength={60} /></label>
        <datalist id="provinces">{data.shipping.map((s: any) => <option key={s.province} value={s.province} />)}</datalist>
        <label>Tarif per kg<input name="perKg" type="number" min={0} required /></label>
        <label>Estimasi<input name="eta" required maxLength={30} placeholder="2-4 hari" /></label>
        <button className="btn primary">Simpan tarif</button>
      </form>
      <ul className="rows panel" data-dodge>{data.shipping.map((s: any) => <li key={s.province}><div><strong>{s.province}</strong><span>{rupiah(s.per_kg)}</span><span className="muted">{s.eta}</span></div></li>)}</ul>
    </>
  )
}

function Outbox() {
  const { data, msg } = useData<any[]>('admin/outbox')
  return (
    <>
      <p className="loose" data-dodge>Email di sini hanya dicatat, tidak dikirim.</p>
      <Note text={msg} />
      {data?.length === 0 && <p className="loose" data-dodge>Belum ada email.</p>}
      <div className="admin-list" data-dodge>{data?.map((m) => <details key={m.id} className="panel"><summary>{m.subject} <span className="muted">untuk {m.to_email}, {tanggal(m.created_at)}</span></summary><pre>{m.body}</pre></details>)}</div>
    </>
  )
}

const TABS = { Pesanan: Orders, Produk: Products, Retur: Returns, Voucher: Vouchers, Pengaturan: Settings, Email: Outbox }

export function AdminApp() {
  const [tab, setTab] = useState<keyof typeof TABS>('Pesanan')
  const Tab = TABS[tab]
  return (
    <div className="wrap page">
      <h1 data-dodge>Admin</h1>
      <div className="admin-tabs" data-dodge role="group" aria-label="Bagian admin">
        {(Object.keys(TABS) as (keyof typeof TABS)[]).map((t) => <button key={t} aria-pressed={t === tab} onClick={() => setTab(t)}>{t}</button>)}
      </div>
      <Tab />
    </div>
  )
}
