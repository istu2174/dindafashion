import { register, registerInput } from '@/lib/auth.ts'
import { body, route, startSession } from '@/lib/http.ts'

export const POST = route(async (req) => {
  const user = await register(await body(req, registerInput))
  await startSession(user.id)
  return user
})
