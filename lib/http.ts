import { cookies } from 'next/headers'
import { z } from 'zod'
import { createSession, sessionUser } from './auth.ts'
import { AppError } from './errors.ts'
import { checkOwner } from './shop.ts'

type Ctx = { params: Promise<Record<string, string>> }
export const SESSION_COOKIE = 'selaya_session'

/** Runs a route and turns known errors into JSON. Anything else is logged and hidden from the client. */
export const route = (fn: (req: Request, params: Record<string, string>) => Promise<unknown>) =>
  async (req: Request, ctx: Ctx) => {
    try {
      const out = await fn(req, await ctx.params)
      return out instanceof Response ? out : Response.json(out ?? { ok: true })
    } catch (e: any) {
      if (e instanceof AppError) return Response.json({ error: e.message }, { status: e.status })
      if (e instanceof z.ZodError) {
        const issue = e.issues[0]
        return Response.json({ error: issue.message, field: issue.path.join('.') }, { status: 400 })
      }
      if (e?.code === '23505') return Response.json({ error: 'Data itu sudah dipakai' }, { status: 409 })
      console.error(e)
      return Response.json({ error: 'Server lagi bermasalah. Coba lagi sebentar.' }, { status: 500 })
    }
  }

export const adminRoute = (fn: (req: Request, params: Record<string, string>) => Promise<unknown>) =>
  route(async (req, params) => {
    const user = await requireUser()
    if (user.role !== 'admin') throw new AppError(403, 'Khusus admin')
    return fn(req, params)
  })

export async function body<T extends z.ZodType>(req: Request, schema: T): Promise<z.output<T>> {
  // Requiring JSON keeps plain cross-site forms out, on top of the SameSite cookie.
  if (!req.headers.get('content-type')?.startsWith('application/json')) throw new AppError(415, 'Kirim data sebagai JSON')
  const json = await req.json().catch(() => {
    throw new AppError(400, 'JSON tidak valid')
  })
  return schema.parse(json)
}

export const numberId = (s: string) => {
  const n = Number(s)
  if (!Number.isSafeInteger(n) || n < 1) throw new AppError(404, 'Data tidak ditemukan')
  return n
}

/** Checks that the signed-in user may use this order, then returns its token. */
export async function orderToken(s: string, look = false) {
  const user = await requireUser()
  if (!z.uuid().safeParse(s).success) throw new AppError(404, 'Pesanan tidak ditemukan')
  await checkOwner(s, user, look)
  return s
}

export const sessionToken = async () => (await cookies()).get(SESSION_COOKIE)?.value
export const currentUser = async () => sessionUser(await sessionToken())
export async function requireUser() {
  const user = await currentUser()
  if (!user) throw new AppError(401, 'Masuk dulu')
  return user
}

export async function startSession(userId: number) {
  const { token, expires } = await createSession(userId)
  ;(await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    expires,
  })
}
