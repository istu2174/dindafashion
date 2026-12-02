import { query } from '@/lib/db.ts'
import { adminRoute } from '@/lib/http.ts'
import { expireOrders } from '@/lib/shop.ts'

export const GET = adminRoute(async (req) => {
  await expireOrders()
  return query(
    `select o.id, o.code, o.token, o.name, o.phone, o.city, o.total, o.status, o.courier, o.resi, o.created_at
     from orders o where ($1::text is null or o.status = $1) order by o.id desc limit 200`,
    [new URL(req.url).searchParams.get('status')],
  )
})
