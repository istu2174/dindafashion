import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { AppError } from '@/lib/errors.ts'
import { getProduct, MAX_QTY } from '@/lib/shop.ts'
import { getStore } from '@/lib/store.ts'
import { Buy } from './Buy.tsx'

const load = cache(async (slug: string): Promise<any> => {
  await getStore()
  return getProduct(slug).catch((e) => {
    if (e instanceof AppError) notFound()
    throw e
  })
})
type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await load((await params).slug)
  return { title: p.name, description: p.description }
}

export default async function Product({ params }: Props) {
  return <Buy p={await load((await params).slug)} max={MAX_QTY} />
}
