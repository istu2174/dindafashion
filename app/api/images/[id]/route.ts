import { query } from '@/lib/db.ts'
import { AppError } from '@/lib/errors.ts'
import { numberId, route } from '@/lib/http.ts'

export const GET = route(async (_req, { id }) => {
  const [img] = await query('select mime, bytes from product_images where id = $1', [numberId(id)])
  if (!img) throw new AppError(404, 'Gambar tidak ditemukan')
  return new Response(img.bytes, {
    headers: {
      'content-type': img.mime,
      'cache-control': 'public, max-age=31536000, immutable',
      'x-content-type-options': 'nosniff',
    },
  })
})
