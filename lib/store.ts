import { cache } from 'react'
import { connection } from 'next/server'
import { query } from './db.ts'

/** Store settings for layouts and pages. connection() keeps database pages out of the build step. */
export const getStore = cache(async () => {
  await connection()
  const [s] = await query<{ store_name: string; wa_number: string; pay_minutes: number }>('select store_name, wa_number, pay_minutes from settings')
  return s
})
