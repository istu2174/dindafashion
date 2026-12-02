'use client'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { api } from '@/lib/client.ts'

export function AuthForm({ to, isNew }: { to: string; isNew: boolean }) {
  const router = useRouter()
  const [signup, setSignup] = useState(isNew)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <form className="panel auth" data-dodge onSubmit={async (e) => {
      e.preventDefault()
      setBusy(true)
      setError('')
      try {
        await api(signup ? 'auth/register' : 'auth/login', 'POST', Object.fromEntries(new FormData(e.currentTarget)))
        router.replace(to)
        router.refresh()
      } catch (err: any) {
        setError(err.message)
        setBusy(false)
      }
    }}>
      <h1>{signup ? 'Buat akun' : 'Masuk'}</h1>
      {signup && <label>Nama<input name="name" required maxLength={100} autoComplete="name" /></label>}
      <label>Email<input name="email" type="email" required autoComplete="email" /></label>
      <label>Password<input name="password" type="password" required minLength={8} autoComplete={signup ? 'new-password' : 'current-password'} /></label>
      {error && <p role="alert" className="error">{error}</p>}
      <button className="btn primary full" disabled={busy}>{signup ? 'Buat akun' : 'Masuk'}</button>
      <button type="button" className="text-btn" onClick={() => { setSignup(!signup); setError('') }}>{signup ? 'Sudah punya akun? Masuk' : 'Belum punya akun? Buat akun'}</button>
    </form>
  )
}
