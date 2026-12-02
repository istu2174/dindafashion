import { credentials, login } from '@/lib/auth.ts'
import { body, route, startSession } from '@/lib/http.ts'

export const POST = route(async (req) => {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'local'
  const user = await login(await body(req, credentials), ip)
  await startSession(user.id)
  return user
})
