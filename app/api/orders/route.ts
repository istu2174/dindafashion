import { body, requireUser, route } from '@/lib/http.ts'
import { checkout, checkoutInput, listOrders } from '@/lib/shop.ts'

export const GET = route(async () => listOrders((await requireUser()).id))

export const POST = route(async (req) => {
  const user = await requireUser()
  return checkout(await body(req, checkoutInput), user)
})
