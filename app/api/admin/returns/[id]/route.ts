import { z } from 'zod'
import { query } from '@/lib/db.ts'
import { AppError } from '@/lib/errors.ts'
import { adminRoute, body, numberId } from '@/lib/http.ts'

const input = z.object({ status: z.enum(['approved', 'rejected', 'done']), adminNote: z.string().trim().max(500).default('') })

export const PATCH = adminRoute(async (req, { id }) => {
  const { status, adminNote } = await body(req, input)
  const [r] = await query('update returns set status = $2, admin_note = $3 where id = $1 returning id, status', [numberId(id), status, adminNote])
  if (!r) throw new AppError(404, 'Pengajuan tidak ditemukan')
  return r
})
