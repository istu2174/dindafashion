import { route } from '@/lib/http.ts'
import { getProduct } from '@/lib/shop.ts'

export const GET = route(async (_req, { slug }) => getProduct(slug))
