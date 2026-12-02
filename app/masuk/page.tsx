import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { currentUser } from '@/lib/http.ts'
import { AuthForm } from './AuthForm.tsx'

export const metadata: Metadata = { title: 'Masuk' }

export default async function Login({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { next, baru } = await searchParams
  // Only plain paths on this site, so a crafted link cannot send someone elsewhere after login.
  const to = typeof next === 'string' && /^\/[a-z0-9/-]*$/i.test(next) && !next.startsWith('//') ? next : '/pesanan'
  if (await currentUser()) redirect(to)
  return <div className="wrap login"><AuthForm to={to} isNew={baru === '1'} /></div>
}
