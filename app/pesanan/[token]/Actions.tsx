'use client'
import { useRouter } from 'next/navigation'
import { useEffect, useState, useTransition } from 'react'
import { api } from '@/lib/client.ts'

export function Actions({ token, status, expiresAt, hasReturn, simulated }: { token: string; status: string; expiresAt: string; hasReturn: boolean; simulated: boolean }) {
  const router = useRouter()
  const [left, setLeft] = useState<number | null>(null)
  const [msg, setMsg] = useState('')
  const [sending, setSending] = useState(false)
  const [refreshing, start] = useTransition()
  const busy = sending || refreshing

  useEffect(() => {
    if (status !== 'pending') return
    const tick = () => {
      const s = Math.max(0, Math.ceil((Date.parse(expiresAt) - Date.now()) / 1000))
      setLeft(s)
      if (s > 0) return
      clearInterval(timer)
      router.refresh()
    }
    const timer = setInterval(tick, 1000)
    tick()
    return () => clearInterval(timer)
  }, [status, expiresAt, router])

  const send = async (path: string, data?: unknown, done = '') => {
    setSending(true)
    setMsg('')
    try {
      await api(`orders/${token}/${path}`, 'POST', data)
      setMsg(done)
    } catch (e: any) {
      setMsg(e.message)
    }
    setSending(false)
    start(() => router.refresh())
  }

  return (
    <>
      {status === 'pending' && (
        <section className="panel pay" data-dodge>
          <h2>Simulasi pembayaran</h2>
          {left !== null && <p>Sisa waktu <strong className="timer">{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</strong></p>}
          {simulated ? (
            <>
              <p className="muted">Tidak ada uang yang berpindah. Pilih hasil yang mau dicoba.</p>
              <div className="actions">
                <button className="btn primary" disabled={busy} onClick={() => send('pay', { result: 'success' })}>Bayar berhasil</button>
                <button className="btn" disabled={busy} onClick={() => send('pay', { result: 'failed' }, 'Pembayaran gagal. Pesanan masih bisa dibayar.')}>Gagal</button>
                <button className="btn" disabled={busy} onClick={() => send('pay', { result: 'expired' })}>Kedaluwarsa</button>
              </div>
            </>
          ) : <p>Pembayaran belum tersedia.</p>}
        </section>
      )}
      {status === 'shipped' && <button className="btn primary" disabled={busy} onClick={() => send('receive')}>Pesanan sudah diterima</button>}
      {['shipped', 'completed'].includes(status) && !hasReturn && (
        <details className="panel" data-dodge>
          <summary>Ajukan tukar ukuran atau retur</summary>
          <form className="fields" onSubmit={(e) => { e.preventDefault(); send('return', Object.fromEntries(new FormData(e.currentTarget))) }}>
            <label>Jenis<select name="kind"><option value="exchange">Tukar ukuran</option><option value="refund">Retur dan uang kembali</option></select></label>
            <label className="wide">Alasan<textarea name="reason" required maxLength={500} rows={3} /></label>
            <button className="btn primary" disabled={busy}>Kirim pengajuan</button>
          </form>
        </details>
      )}
      <p role="status" className="msg" data-dodge>{msg}</p>
    </>
  )
}
