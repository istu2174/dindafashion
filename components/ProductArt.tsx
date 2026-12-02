import Image from 'next/image'
import { colorHex } from '@/lib/format.ts'
import { Garment } from './Garment.tsx'

export function ProductArt(p: { imageId: number | null; name: string; category: string; color: string; sizes: string; priority?: boolean }) {
  return p.imageId
    ? <div className="art photo" data-glow><Image src={`/api/images/${p.imageId}`} alt={p.name} fill sizes={p.sizes} preload={p.priority} /></div>
    : <div className="art rail" data-glow data-kind={p.category.toLowerCase()} data-color={colorHex(p.color)} role="img" aria-label={`Ilustrasi ${p.name} warna ${p.color}`}><Garment category={p.category} color={p.color} /></div>
}
