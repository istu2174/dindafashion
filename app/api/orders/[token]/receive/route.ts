import { orderToken, route } from '@/lib/http.ts'
import { receiveOrder } from '@/lib/shop.ts'

export const POST = route(async (_req, { token }) => receiveOrder(await orderToken(token)))
