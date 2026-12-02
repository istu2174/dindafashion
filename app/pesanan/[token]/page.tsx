import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { z } from 'zod'
import { AppError } from '@/lib/errors.ts'
import { rupiah, RETURN_STATUS, STATUS, tanggal } from '@/lib/format.ts'
import { currentUser } from '@/lib/http.ts'
import { checkOwner, getOrder } from '@/lib/shop.ts'
import { getStore } from '@/lib/store.ts'
import { Actions } from './Actions.tsx'

export const metadata: Metadata = { title: 'Detail pesanan', robots: { index: false }, referrer: 'no-referrer' }
const STEPS = ['pending', 'paid', 'shipped', 'completed']

export default async function Order({ params }: { params: Promise<{ token: string }> }) {
  await getStore()
  const { token } = await params
  if (!z.uuid().safeParse(token).success) notFound()
  const user = await currentUser()
  if (!user) redirect(`/masuk?next=/pesanan/${token}`)
  const [own, o]: [boolean, any] = await Promise.all([checkOwner(token, user, true), getOrder(token)]).catch((e) => {
    if (e instanceof AppError) notFound()
    throw e
  })
  const at = STEPS.indexOf(o.status)
  return (
    <div className="wrap page narrow">
      <div className="order-head" data-dodge>
      <p className="muted">Pesanan {o.code}, {tanggal(o.created_at)}</p>
      <h1>{STATUS[o.status]}</h1>
      {at >= 0 && (
        <ol className="track">
          {['Dibuat', 'Dibayar', 'Dikirim', 'Selesai'].map((s, i) => <li key={s} className={i <= at ? 'on' : ''} aria-current={i === at ? 'step' : undefined}>{s}</li>)}
        </ol>
      )}
      </div>
      {o.resi && <p className="panel" data-dodge>Kurir <strong>{o.courier}</strong>, resi <strong>{o.resi}</strong></p>}
      {own && <Actions token={token} status={o.status} expiresAt={new Date(o.expires_at).toISOString()} hasReturn={!!o.return} simulated={process.env.PAYMENT_MODE === 'simulasi'} />}
      {o.return && <p className="panel" data-dodge>{o.return.kind === 'exchange' ? 'Tukar ukuran' : 'Retur'}: <strong>{RETURN_STATUS[o.return.status]}</strong>. Alasan: {o.return.reason}{o.return.adminNote && `. Catatan toko: ${o.return.adminNote}`}</p>}

      <section className="panel" data-dodge>
        <h2>Isi pesanan</h2>
        <ul className="rows">{o.items.map((i: any, n: number) => <li key={n}><div><strong>{i.name}</strong><span>{i.color}, {i.size}</span><span>{i.qty} x {rupiah(i.price)}</span></div></li>)}</ul>
        <dl className="sum">
          <div><dt>Subtotal</dt><dd>{rupiah(o.subtotal)}</dd></div>
          {o.discount > 0 && <div><dt>Diskon {o.voucher_code}</dt><dd>-{rupiah(o.discount)}</dd></div>}
          <div><dt>Ongkir</dt><dd>{rupiah(o.shipping)}</dd></div>
          <div className="total"><dt>Total</dt><dd>{rupiah(o.total)}</dd></div>
        </dl>
      </section>
      <section className="panel" data-dodge>
        <h2>Alamat</h2>
        <p>{o.name}, {o.phone}<br />{o.address}<br />{o.city}, {o.province} {o.postal_code}</p>
        {o.note && <p className="muted">Catatan: {o.note}</p>}
      </section>
    </div>
  )
}
