import { body, orderToken, route } from '@/lib/http.ts'
import { requestReturn, returnInput } from '@/lib/shop.ts'

export const POST = route(async (req, { token }) => requestReturn(await orderToken(token), await body(req, returnInput)))
