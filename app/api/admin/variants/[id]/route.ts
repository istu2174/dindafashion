import { adminRoute, body, numberId } from '@/lib/http.ts'
import { adjustStock, stockInput } from '@/lib/shop.ts'

export const PATCH = adminRoute(async (req, { id }) => adjustStock(numberId(id), (await body(req, stockInput)).delta))
