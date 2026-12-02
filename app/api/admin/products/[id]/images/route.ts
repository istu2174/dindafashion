import { query } from '@/lib/db.ts'
import { AppError } from '@/lib/errors.ts'
import { adminRoute, numberId } from '@/lib/http.ts'

const MAX_BYTES = 2 * 1024 * 1024

/** Trusts the file's first bytes, not the type the client claims. */
function imageMime(b: Buffer) {
  if (b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'image/jpeg'
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png'
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'image/webp'
  return null
}

export const POST = adminRoute(async (req, { id }) => {
  const file = (await req.formData().catch(() => null))?.get('file')
  if (!(file instanceof File)) throw new AppError(400, 'File gambar belum dipilih')
  if (file.size > MAX_BYTES) throw new AppError(413, 'Gambar maksimal 2 MB')
  const bytes = Buffer.from(await file.arrayBuffer())
  const mime = imageMime(bytes)
  if (!mime) throw new AppError(400, 'Gambar harus JPG, PNG, atau WebP')
  const [img] = await query(
    'insert into product_images (product_id, mime, bytes) select id, $2, $3 from products where id = $1 returning id',
    [numberId(id), mime, bytes],
  )
  if (!img) throw new AppError(404, 'Produk tidak ditemukan')
  return img
})
