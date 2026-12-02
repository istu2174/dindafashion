import { query } from '@/lib/db.ts'
import { adminRoute } from '@/lib/http.ts'

export const GET = adminRoute(() =>
  query('select r.*, o.code, o.token, o.name, o.phone from returns r join orders o on o.id = r.order_id order by r.id desc limit 200'),
)
