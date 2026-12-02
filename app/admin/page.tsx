import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { currentUser } from '@/lib/http.ts'
import { AdminApp } from './AdminApp.tsx'

export const metadata: Metadata = { title: 'Admin', robots: { index: false } }

// This only decides what to show. Every /api/admin route checks the role again.
export default async function Admin() {
  const user = await currentUser()
  if (!user) redirect('/masuk?next=/admin')
  if (user.role !== 'admin') redirect('/pesanan')
  return <AdminApp />
}
