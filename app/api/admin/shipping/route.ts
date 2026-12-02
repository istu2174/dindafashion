import { z } from 'zod'
import { query } from '@/lib/db.ts'
import { adminRoute, body } from '@/lib/http.ts'

const input = z.object({
  province: z.string().trim().min(1).max(60),
  perKg: z.number().int().min(0).max(10_000_000),
  eta: z.string().trim().min(1).max(30),
})

export const PUT = adminRoute(async (req) => {
  const r = await body(req, input)
  await query(
    'insert into shipping_rates (province, per_kg, eta) values ($1,$2,$3) on conflict (province) do update set per_kg = excluded.per_kg, eta = excluded.eta',
    [r.province, r.perKg, r.eta],
  )
})
