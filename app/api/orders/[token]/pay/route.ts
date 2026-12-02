import { z } from 'zod'
import { body, orderToken, route } from '@/lib/http.ts'
import { simulatePayment } from '@/lib/shop.ts'

const input = z.object({ result: z.enum(['success', 'failed', 'expired']) })

export const POST = route(async (req, { token }) => simulatePayment(await orderToken(token), (await body(req, input)).result))
