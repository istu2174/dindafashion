import { z } from 'zod'
import { query } from '@/lib/db.ts'
import { adminRoute, body } from '@/lib/http.ts'

const input = z
  .object({
    code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{3,30}$/, 'Kode voucher hanya huruf dan angka'),
    kind: z.enum(['percent', 'fixed']),
    value: z.number().int().positive().max(100_000_000),
    maxDiscount: z.number().int().positive().max(100_000_000).nullable().default(null),
    minSubtotal: z.number().int().min(0).max(1_000_000_000).default(0),
    quota: z.number().int().min(0).max(1_000_000),
    expiresAt: z.iso.datetime({ offset: true }).nullable().default(null),
    active: z.boolean().default(true),
  })
  .refine((v) => v.kind === 'fixed' || v.value <= 100, 'Diskon persen maksimal 100')

export const GET = adminRoute(() => query('select * from vouchers order by code'))

export const PUT = adminRoute(async (req) => {
  const v = await body(req, input)
  const [saved] = await query(
    `insert into vouchers (code, kind, value, max_discount, min_subtotal, quota, expires_at, active) values ($1,$2,$3,$4,$5,$6,$7,$8)
     on conflict (code) do update set kind = excluded.kind, value = excluded.value, max_discount = excluded.max_discount,
       min_subtotal = excluded.min_subtotal, quota = excluded.quota, expires_at = excluded.expires_at, active = excluded.active
     returning *`,
    [v.code, v.kind, v.value, v.maxDiscount, v.minSubtotal, v.quota, v.expiresAt, v.active],
  )
  return saved
})
