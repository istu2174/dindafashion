import { route } from '@/lib/http.ts'
import { listInput, listProducts } from '@/lib/shop.ts'

export const GET = route(async (req) => listProducts(listInput.parse(Object.fromEntries(new URL(req.url).searchParams))))
