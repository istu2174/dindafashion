import { randomInt } from 'node:crypto'
import { z } from 'zod'
import type { User } from './auth.ts'
import { query, tx, type Query, type Row } from './db.ts'
import { AppError } from './errors.ts'

export const MAX_QTY = 10
const LOW_STOCK = 5

export const stockLabel = (stock: number) =>
  stock <= 0 ? 'Habis' : stock <= LOW_STOCK ? `Sisa ${stock}` : 'Tersedia'

const id = z.number().int().positive()
const text = (max: number) => z.string().trim().min(1).max(max)

const cart = z.object({
  items: z
    .array(z.object({ variantId: id, qty: z.number().int().min(1).max(MAX_QTY, `Maksimal ${MAX_QTY} per varian. Pesan lebih banyak lewat WhatsApp.`) }))
    .min(1, 'Keranjang kosong')
    .max(30)
    .refine((a) => new Set(a.map((i) => i.variantId)).size === a.length, 'Ada varian yang dobel di keranjang'),
  voucher: z.string().trim().toUpperCase().max(30).optional(),
})
export const quoteInput = cart.extend({ province: text(60).optional() })
export const checkoutInput = cart.extend({
  checkoutKey: z.uuid(),
  expectedTotal: z.number().int().min(0),
  name: text(100),
  phone: z.string().trim().regex(/^(\+62|62|0)8\d{7,11}$/, 'Nomor HP tidak valid'),
  address: text(500),
  city: text(100),
  postalCode: z.string().regex(/^\d{5}$/, 'Kode pos harus 5 angka'),
  province: text(60),
  note: z.string().trim().max(300).default(''),
})

/** Prices a cart from database values. Pass lock inside a transaction to hold the variant rows. */
async function price(q: Query, input: z.infer<typeof quoteInput>, lock = false) {
  const ids = input.items.map((i) => i.variantId)
  // Every path that changes stock locks variants in id order, which prevents deadlocks.
  if (lock) await q('select id from variants where id = any($1::bigint[]) order by id for update', [ids])
  const rows = await q(
    `select v.id, v.color, v.size, v.stock, p.name, p.price, p.weight_grams
     from variants v join products p on p.id = v.product_id
     where v.id = any($1::bigint[]) and v.active and p.active`,
    [ids],
  )
  const byId = new Map(rows.map((r) => [r.id, r]))
  const lines = input.items.map(({ variantId, qty }) => {
    const v = byId.get(variantId)
    if (!v) throw new AppError(409, 'Ada produk yang sudah tidak dijual')
    if (v.stock < qty) throw new AppError(409, `Stok ${v.name} ${v.color}/${v.size}: ${stockLabel(v.stock)}`)
    return { variantId, qty, name: v.name, color: v.color, size: v.size, price: v.price, weight: v.weight_grams }
  })
  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0)

  let discount = 0
  if (input.voucher) {
    const [v] = await q(
      `select * from vouchers where code = $1 and active and (expires_at is null or expires_at > now())${lock ? ' for update' : ''}`,
      [input.voucher],
    )
    if (!v) throw new AppError(400, 'Voucher tidak berlaku')
    if (v.used >= v.quota) throw new AppError(400, 'Kuota voucher habis')
    if (subtotal < v.min_subtotal) throw new AppError(400, `Minimal belanja Rp ${v.min_subtotal.toLocaleString('id-ID')}`)
    const raw = v.kind === 'percent' ? Math.floor((subtotal * v.value) / 100) : v.value
    discount = Math.min(raw, v.max_discount ?? raw, subtotal)
  }

  let shipping = 0
  let eta: string | null = null
  if (input.province) {
    const [rate] = await q('select per_kg, eta from shipping_rates where province = $1', [input.province])
    if (!rate) throw new AppError(400, 'Belum ada ongkir untuk provinsi itu')
    const kg = Math.ceil(lines.reduce((s, l) => s + l.weight * l.qty, 0) / 1000)
    shipping = rate.per_kg * kg
    eta = rate.eta
  }
  return { lines, subtotal, discount, shipping, eta, total: subtotal - discount + shipping }
}

export async function quote(input: z.infer<typeof quoteInput>) {
  await expireOrders()
  return price(query, input)
}

const mail = (q: Query, o: Row, subject: string, body: string) =>
  q('insert into outbox (to_email, subject, body) values ($1, $2, $3)', [
    o.email,
    `[${o.code}] ${subject}`,
    `Halo ${o.name},\n\n${body}\n\nLihat pesanan: ${process.env.APP_URL ?? ''}/pesanan/${o.token}`,
  ])

const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'
const newCode = () => 'DF' + Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('')

export async function checkout(input: z.infer<typeof checkoutInput>, user: Pick<User, 'id' | 'email'>) {
  await expireOrders()
  const existing = () => query('select token, code from orders where checkout_key = $1 and user_id = $2', [input.checkoutKey, user.id])
  // A double click or a retry sends the same key and gets the same order back.
  const [again] = await existing()
  if (again) return again
  try {
    return await tx(async (q) => {
      const p = await price(q, input, true)
      if (p.total !== input.expectedTotal) throw new AppError(409, 'Harga berubah. Cek lagi totalnya sebelum lanjut.')
      const [order] = await q(
        `insert into orders (code, checkout_key, user_id, name, email, phone, address, city, postal_code, province, note,
           subtotal, discount, shipping, total, voucher_code, expires_at)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,
           now() + (select pay_minutes from settings) * interval '1 minute')
         returning *`,
        [newCode(), input.checkoutKey, user.id, input.name, user.email, input.phone, input.address, input.city,
          input.postalCode, input.province, input.note, p.subtotal, p.discount, p.shipping, p.total, input.voucher || null],
      )
      for (const l of p.lines) {
        await q('update variants set stock = stock - $2 where id = $1', [l.variantId, l.qty])
        await q(
          'insert into order_items (order_id, variant_id, product_name, color, size, price, qty) values ($1,$2,$3,$4,$5,$6,$7)',
          [order.id, l.variantId, l.name, l.color, l.size, l.price, l.qty],
        )
      }
      if (input.voucher) await q('update vouchers set used = used + 1 where code = $1', [input.voucher])
      await mail(q, order, 'Pesanan dibuat', `Total Rp ${order.total.toLocaleString('id-ID')}. Bayar sebelum batas waktu supaya stok tetap disimpan.`)
      return { token: order.token, code: order.code }
    })
  } catch (e) {
    // Two identical requests at once: the loser may fail on the key or on stock the winner just took.
    const [winner] = await existing()
    if (winner) return winner
    throw e
  }
}

/** Moves one locked order to a closed status and gives its stock and voucher back. */
async function release(q: Query, order: Row, status: 'expired' | 'cancelled') {
  await q('select id from variants where id in (select variant_id from order_items where order_id = $1) order by id for update', [order.id])
  await q('update orders set status = $2 where id = $1', [order.id, status])
  await q('update variants v set stock = v.stock + i.qty from order_items i where i.order_id = $1 and i.variant_id = v.id', [order.id])
  if (order.voucher_code) await q('update vouchers set used = used - 1 where code = $1', [order.voucher_code])
  await mail(q, order, status === 'expired' ? 'Pesanan kedaluwarsa' : 'Pesanan dibatalkan', 'Stok untuk pesanan ini sudah dilepas.')
}

/** Runs on reads instead of a cron job. One short transaction per order. */
export async function expireOrders() {
  const due = await query("select id from orders where status = 'pending' and expires_at <= now() order by id limit 50")
  for (const { id } of due)
    await tx(async (q) => {
      const [o] = await q("select * from orders where id = $1 and status = 'pending' for update skip locked", [id])
      if (o) await release(q, o, 'expired')
    })
}

const lockOrder = async (q: Query, column: 'token' | 'id', value: string | number) => {
  const [o] = await q(`select * from orders where ${column} = $1 for update`, [value])
  if (!o) throw new AppError(404, 'Pesanan tidak ditemukan')
  return o
}

export async function simulatePayment(token: string, result: 'success' | 'failed' | 'expired') {
  if (process.env.PAYMENT_MODE !== 'simulasi') throw new AppError(403, 'Pembayaran simulasi tidak aktif')
  await expireOrders()
  await tx(async (q) => {
    const o = await lockOrder(q, 'token', token)
    if (o.status === 'paid' && result === 'success') return
    if (o.status !== 'pending') throw new AppError(409, 'Pesanan ini sudah tidak menunggu pembayaran')
    if (result === 'expired' || o.expires_at <= new Date()) return release(q, o, 'expired')
    if (result === 'failed') return
    await q("update orders set status = 'paid', paid_at = now() where id = $1", [o.id])
    await mail(q, o, 'Pembayaran diterima', 'Pesanan kamu sedang disiapkan.')
  })
}

export const receiveOrder = (token: string) =>
  tx(async (q) => {
    const o = await lockOrder(q, 'token', token)
    if (o.status !== 'shipped') throw new AppError(409, 'Pesanan belum dikirim atau sudah selesai')
    await q("update orders set status = 'completed' where id = $1", [o.id])
  })

export const returnInput = z.object({ kind: z.enum(['exchange', 'refund']), reason: text(500) })
export const requestReturn = (token: string, input: z.infer<typeof returnInput>) =>
  tx(async (q) => {
    const o = await lockOrder(q, 'token', token)
    if (!['shipped', 'completed'].includes(o.status)) throw new AppError(409, 'Tukar atau retur bisa diajukan setelah pesanan dikirim')
    const made = await q(
      'insert into returns (order_id, kind, reason) values ($1, $2, $3) on conflict (order_id) do nothing returning id',
      [o.id, input.kind, input.reason],
    )
    if (!made.length) throw new AppError(409, 'Tukar atau retur untuk pesanan ini sudah diajukan')
    await mail(q, o, 'Pengajuan tukar/retur diterima', 'Kami cek dulu, hasilnya dikabari lewat email.')
  })

export const orderUpdate = z.discriminatedUnion('action', [
  z.object({ action: z.literal('ship'), courier: text(50), resi: text(50) }),
  z.object({ action: z.literal('cancel') }),
])
export const updateOrder = (orderId: number, input: z.infer<typeof orderUpdate>) =>
  tx(async (q) => {
    const o = await lockOrder(q, 'id', orderId)
    if (input.action === 'cancel') {
      if (!['pending', 'paid'].includes(o.status)) throw new AppError(409, 'Pesanan ini tidak bisa dibatalkan')
      return release(q, o, 'cancelled')
    }
    if (o.status !== 'paid') throw new AppError(409, 'Hanya pesanan yang sudah dibayar yang bisa dikirim')
    await q("update orders set status = 'shipped', courier = $2, resi = $3 where id = $1", [o.id, input.courier, input.resi])
    await mail(q, o, 'Pesanan dikirim', `Kurir ${input.courier}, resi ${input.resi}.`)
  })

export async function getOrder(token: string) {
  await expireOrders()
  const [o] = await query(
    `select o.code, o.token, o.name, o.email, o.phone, o.address, o.city, o.postal_code, o.province, o.note, o.subtotal,
       o.discount, o.shipping, o.total, o.voucher_code, o.status, o.courier, o.resi, o.expires_at, o.paid_at, o.created_at,
       (select json_agg(json_build_object('name', i.product_name, 'color', i.color, 'size', i.size, 'price', i.price, 'qty', i.qty) order by i.id)
        from order_items i where i.order_id = o.id) as items,
       (select json_build_object('kind', r.kind, 'reason', r.reason, 'status', r.status, 'adminNote', r.admin_note)
        from returns r where r.order_id = o.id) as return
     from orders o where o.token = $1`,
    [token],
  )
  if (!o) throw new AppError(404, 'Pesanan tidak ditemukan')
  return o
}

/** Buyers reach only their own orders. Admins may open any order to look, not act on it. */
export async function checkOwner(token: string, user: Pick<User, 'id' | 'role'>, look = false) {
  const [o] = await query('select user_id from orders where token = $1', [token])
  const own = !!o && o.user_id === user.id
  if (!own && !(o && look && user.role === 'admin')) throw new AppError(404, 'Pesanan tidak ditemukan')
  return own
}

export async function listOrders(userId: number) {
  await expireOrders()
  return query(
    `select o.code, o.token, o.status, o.total, o.created_at,
       (select string_agg(i.product_name || ' ' || i.color || ' ' || i.size || ' x' || i.qty, ', ' order by i.id) from order_items i where i.order_id = o.id) as items
     from orders o where o.user_id = $1 order by o.id desc limit 100`,
    [userId],
  )
}

export const listInput = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.string().max(60).optional(),
  color: z.string().max(60).optional(),
  size: z.string().max(20).optional(),
  sort: z.enum(['new', 'cheap', 'expensive']).default('new'),
  page: z.coerce.number().int().min(1).max(1000).default(1),
})
const SORT = { new: 'p.id desc', cheap: 'p.price, p.id', expensive: 'p.price desc, p.id' }
const PER_PAGE = 24

export async function listProducts(f: z.infer<typeof listInput>) {
  await expireOrders()
  const rows = await query(
    `select p.slug, p.name, p.category, p.price, p.compare_price,
       (select min(id) from product_images where product_id = p.id) as image_id,
       coalesce((select color from variants where product_id = p.id and active order by stock = 0, id limit 1), '') as color,
       (select coalesce(sum(stock), 0) from variants where product_id = p.id and active) as stock,
       (select json_agg(json_build_object('color', color, 'size', size, 'stock', stock) order by id) from variants where product_id = p.id and active) as variants,
       count(*) over () as total
     from products p
     where p.active
       and ($1::text is null or strpos(lower(p.name), lower($1)) > 0)
       and ($2::text is null or p.category = $2)
       and (($3::text is null and $4::text is null) or exists (
         select 1 from variants v where v.product_id = p.id and v.active and v.stock > 0
           and ($3::text is null or v.color = $3) and ($4::text is null or v.size = $4)))
     order by ${SORT[f.sort]} limit ${PER_PAGE} offset $5`,
    [f.q || null, f.category || null, f.color || null, f.size || null, (f.page - 1) * PER_PAGE],
  )
  return {
    total: rows[0]?.total ?? 0,
    perPage: PER_PAGE,
    products: rows.map(({ total, stock, ...p }) => ({ ...p, stockLabel: stockLabel(stock) })),
  }
}

export async function getProduct(slug: string) {
  await expireOrders()
  const [p] = await query(
    'select id, slug, name, description, category, price, compare_price, weight_grams, size_chart from products where slug = $1 and active',
    [slug],
  )
  if (!p) throw new AppError(404, 'Produk tidak ditemukan')
  const [variants, images, [s]] = await Promise.all([
    query('select id, color, size, stock from variants where product_id = $1 and active order by id', [p.id]),
    query('select id from product_images where product_id = $1 order by id', [p.id]),
    query('select wa_number from settings'),
  ])
  const ask = encodeURIComponent(`Halo, saya mau tanya pesanan jumlah banyak untuk ${p.name}.`)
  return {
    ...p,
    variants: variants.map((v) => ({ ...v, stockLabel: stockLabel(v.stock) })),
    imageIds: images.map((i) => i.id),
    waLink: s.wa_number ? `https://wa.me/${s.wa_number}?text=${ask}` : null,
  }
}

export const productInput = z
  .object({
    slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Slug hanya huruf kecil, angka, dan strip').max(100),
    name: text(150),
    description: z.string().trim().max(5000).default(''),
    category: text(60),
    price: z.number().int().positive().max(50_000_000),
    comparePrice: z.number().int().positive().max(100_000_000).nullable().default(null),
    weightGrams: z.number().int().positive().max(50_000),
    sizeChart: z.array(z.object({ size: text(20), bust: z.number().positive(), length: z.number().positive() })).max(20).default([]),
    active: z.boolean().default(true),
    variants: z.array(z.object({ color: text(60), size: text(20), stock: z.number().int().min(0).max(100_000) })).min(1).max(200),
  })
  .refine((p) => p.comparePrice === null || p.comparePrice > p.price, 'Harga coret harus lebih besar dari harga jual')

/** Stock is only set for new variants; later changes go through adjustStock so a sale in between is not lost. */
export const saveProduct = (input: z.infer<typeof productInput>, productId: number | null) =>
  tx(async (q) => {
    const values = [input.slug, input.name, input.description, input.category, input.price, input.comparePrice, input.weightGrams, JSON.stringify(input.sizeChart), input.active]
    const [p] = productId
      ? await q('update products set slug=$1, name=$2, description=$3, category=$4, price=$5, compare_price=$6, weight_grams=$7, size_chart=$8::jsonb, active=$9 where id=$10 returning id', [...values, productId])
      : await q('insert into products (slug, name, description, category, price, compare_price, weight_grams, size_chart, active) values ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9) returning id', values)
    if (!p) throw new AppError(404, 'Produk tidak ditemukan')
    await q('select id from variants where product_id = $1 order by id for update', [p.id])
    await q('update variants set active = false where product_id = $1', [p.id])
    for (const v of input.variants)
      await q(
        'insert into variants (product_id, color, size, stock) values ($1,$2,$3,$4) on conflict (product_id, color, size) do update set active = true',
        [p.id, v.color, v.size, v.stock],
      )
    return { id: p.id }
  })

export const stockInput = z.object({ delta: z.number().int().min(-100_000).max(100_000) })
export async function adjustStock(variantId: number, delta: number) {
  const [v] = await query('update variants set stock = stock + $2 where id = $1 and stock + $2 >= 0 returning id, stock', [variantId, delta])
  if (!v) throw new AppError(409, 'Varian tidak ada atau stok jadi minus')
  return v
}
