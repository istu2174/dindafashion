import { query } from '@/lib/db.ts'
import { adminRoute, numberId } from '@/lib/http.ts'

export const DELETE = adminRoute(async (_req, { id }) => {
  await query('delete from product_images where id = $1', [numberId(id)])
})
