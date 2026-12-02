import { orderToken, route } from '@/lib/http.ts'
import { getOrder } from '@/lib/shop.ts'

export const GET = route(async (_req, { token }) => getOrder(await orderToken(token, true)))
