'use client'
import { useRouter } from 'next/navigation'
import { api } from '@/lib/client.ts'

export function Logout() {
  const router = useRouter()
  return <button className="btn" onClick={async () => { await api('auth/logout', 'POST').catch(() => {}); router.refresh() }}>Keluar</button>
}
