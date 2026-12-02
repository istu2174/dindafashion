'use client'
import { useSyncExternalStore } from 'react'

export class ApiError extends Error {
  field?: string
  constructor(message: string, field?: string) {
    super(message)
    this.field = field
  }
}

export async function api<T = any>(path: string, method = 'GET', data?: unknown): Promise<T> {
  const form = data instanceof FormData
  const res = await fetch(`/api/${path}`, {
    method,
    headers: data && !form ? { 'content-type': 'application/json' } : undefined,
    body: data ? (form ? data : JSON.stringify(data)) : undefined,
  }).catch(() => {
    throw new ApiError('Koneksi bermasalah. Coba lagi.')
  })
  const json = await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(json?.error ?? 'Server lagi bermasalah. Coba lagi sebentar.', json?.field)
  return json
}

// crypto.randomUUID is missing on plain http, which is how a phone opens the dev server over wifi.
export const uuid = () =>
  '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) =>
    (+c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (+c / 4)))).toString(16))

export type CartItem = {
  variantId: number; qty: number; slug: string; name: string; category: string
  color: string; size: string; price: number; imageId: number | null
}
const KEY = 'selaya-cart'
const EMPTY: CartItem[] = []
let raw: string | null = null
let items = EMPTY
let memory: string | null = null // used when the browser blocks storage

const read = () => {
  let now = memory
  try { now = localStorage.getItem(KEY) } catch {}
  if (now !== raw) {
    raw = now
    try {
      const parsed = JSON.parse(now ?? '[]')
      items = Array.isArray(parsed) ? parsed : EMPTY
    } catch { items = EMPTY }
  }
  return items
}
const subscribe = (fn: () => void) => {
  addEventListener('storage', fn)
  addEventListener('cart', fn)
  return () => {
    removeEventListener('storage', fn)
    removeEventListener('cart', fn)
  }
}
export const useCart = () => useSyncExternalStore(subscribe, read, () => EMPTY)
export function setCart(next: CartItem[]) {
  memory = JSON.stringify(next)
  try { localStorage.setItem(KEY, memory) } catch {}
  dispatchEvent(new Event('cart'))
}
export function addToCart(item: CartItem, max: number) {
  const cart = read()
  const old = cart.find((i) => i.variantId === item.variantId)
  const qty = Math.min((old?.qty ?? 0) + item.qty, max)
  setCart(old ? cart.map((i) => (i === old ? { ...item, qty } : i)) : [...cart, { ...item, qty }])
}
