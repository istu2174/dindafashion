import { z } from 'zod'
import { query } from '@/lib/db.ts'
import { adminRoute, body } from '@/lib/http.ts'

const input = z.object({
  storeName: z.string().trim().min(1).max(60),
  // Accepts 08..., +628... or 628... and stores the form wa.me needs. Empty hides the button.
  waNumber: z
    .string()
    .transform((s) => s.replace(/[^0-9]/g, '').replace(/^0/, '62'))
    .refine((s) => s === '' || /^62[0-9]{8,13}$/.test(s), 'Nomor WA tidak valid'),
  payMinutes: z.number().int().min(5).max(1440),
})

export const PUT = adminRoute(async (req) => {
  const s = await body(req, input)
  const [saved] = await query(
    'update settings set store_name = $1, wa_number = $2, pay_minutes = $3 returning store_name, wa_number, pay_minutes',
    [s.storeName, s.waNumber, s.payMinutes],
  )
  return saved
})
