import { cookies } from 'next/headers'
import { endSession } from '@/lib/auth.ts'
import { route, SESSION_COOKIE, sessionToken } from '@/lib/http.ts'

export const POST = route(async () => {
  const token = await sessionToken()
  if (token) await endSession(token)
  ;(await cookies()).delete(SESSION_COOKIE)
})
