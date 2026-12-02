import { adminRoute, body, numberId } from '@/lib/http.ts'
import { productInput, saveProduct } from '@/lib/shop.ts'

export const PUT = adminRoute(async (req, { id }) => saveProduct(await body(req, productInput), numberId(id)))
