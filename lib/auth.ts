import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { z } from 'zod'
import { query } from './db.ts'
import { AppError } from './errors.ts'

const kdf = promisify(scrypt) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>
const SESSION_DAYS = 14
const MAX_FAILURES = 8

export type User = { id: number; email: string; name: string; role: 'customer' | 'admin' }

export const credentials = z.object({
  email: z.email('Email tidak valid').max(200).toLowerCase(),
  password: z.string().min(8, 'Password minimal 8 karakter').max(200),
})
export const registerInput = credentials.extend({ name: z.string().trim().min(1).max(100) })

export async function hashPassword(password: string) {
  const salt = randomBytes(16)
  return `${salt.toString('hex')}:${(await kdf(password, salt, 32)).toString('hex')}`
}

async function verifyPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(':').map((s) => Buffer.from(s, 'hex'))
  return timingSafeEqual(await kdf(password, salt, 32), hash)
}

// Checked when the email is unknown, so response time does not reveal which emails exist.
const DUMMY = `${'00'.repeat(16)}:${'00'.repeat(32)}`
const sha = (s: string) => createHash('sha256').update(s).digest('hex')

export async function register(input: z.infer<typeof registerInput>) {
  const [u] = await query<User>(
    'insert into users (email, password_hash, name) values ($1,$2,$3) on conflict (email) do nothing returning id, email, name, role',
    [input.email, await hashPassword(input.password), input.name],
  )
  if (!u) throw new AppError(409, 'Email sudah terdaftar')
  return u
}

export async function login(input: z.infer<typeof credentials>, ip: string): Promise<User> {
  const key = sha(`${ip}|${input.email}`)
  await query("delete from login_failures where at < now() - interval '15 minutes'")
  const [{ n }] = await query('select count(*)::int as n from login_failures where key = $1', [key])
  if (n >= MAX_FAILURES) throw new AppError(429, 'Terlalu banyak percobaan. Coba lagi 15 menit lagi.')
  const [u] = await query('select * from users where email = $1', [input.email])
  if (!(await verifyPassword(input.password, u?.password_hash ?? DUMMY)) || !u) {
    await query('insert into login_failures (key) values ($1)', [key])
    throw new AppError(401, 'Email atau password salah')
  }
  return { id: u.id, email: u.email, name: u.name, role: u.role }
}

export async function createSession(userId: number) {
  const token = randomBytes(32).toString('base64url')
  const expires = new Date(Date.now() + SESSION_DAYS * 86_400_000)
  await query('delete from sessions where expires_at < now()')
  await query('insert into sessions (token_hash, user_id, expires_at) values ($1,$2,$3)', [sha(token), userId, expires])
  return { token, expires }
}

export async function sessionUser(token: string | undefined): Promise<User | null> {
  if (!token) return null
  const [u] = await query<User>(
    'select u.id, u.email, u.name, u.role from sessions s join users u on u.id = s.user_id where s.token_hash = $1 and s.expires_at > now()',
    [sha(token)],
  )
  return u ?? null
}

export const endSession = (token: string) => query('delete from sessions where token_hash = $1', [sha(token)])
