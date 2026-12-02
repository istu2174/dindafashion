import { body, route } from '@/lib/http.ts'
import { quote, quoteInput } from '@/lib/shop.ts'

export const POST = route(async (req) => quote(await body(req, quoteInput)))
