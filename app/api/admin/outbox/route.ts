import { query } from '@/lib/db.ts'
import { adminRoute } from '@/lib/http.ts'

export const GET = adminRoute(() => query('select * from outbox order by id desc limit 200'))
