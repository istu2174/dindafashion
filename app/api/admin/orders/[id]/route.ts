import { adminRoute, body, numberId } from '@/lib/http.ts'
import { orderUpdate, updateOrder } from '@/lib/shop.ts'

export const PATCH = adminRoute(async (req, { id }) => updateOrder(numberId(id), await body(req, orderUpdate)))
