import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { before, test } from 'node:test'

process.env.PGLITE_DIR = 'memory://'
process.env.PAYMENT_MODE = 'simulasi'
delete process.env.DATABASE_URL

const { migrate, query } = await import('../lib/db.ts')
const shop = await import('../lib/shop.ts')
const auth = await import('../lib/auth.ts')

let variant: number
let buyer: { id: number; email: string; role: 'customer' | 'admin' }
const stock = async () => (await query('select stock from variants where id = $1', [variant]))[0].stock
const used = async () => (await query("select used from vouchers where code = 'TEST10'"))[0].used
const order = async (over: Record<string, unknown> = {}) =>
  shop.checkout(
    shop.checkoutInput.parse({
      checkoutKey: randomUUID(), items: [{ variantId: variant, qty: 2 }], province: 'Sumatera Selatan', expectedTotal: 244000,
      name: 'Pembeli Tes', phone: '081234567890', address: 'Jl. Contoh 1', city: 'Palembang', postalCode: '30111', ...over,
    }),
    buyer,
  )
const code = (status: number) => (e: any) => e.status === status

before(async () => {
  await migrate()
  await migrate() // safe to run twice
  buyer = await auth.register({ email: 'tes@example.com', password: 'rahasia-123', name: 'Pembeli Tes' })
  await query("insert into shipping_rates values ('Sumatera Selatan', 22000, '2-5 hari')")
  await query("insert into vouchers (code, kind, value, max_discount, min_subtotal, quota) values ('TEST10', 'percent', 10, 15000, 100000, 1)")
  const { id } = await shop.saveProduct(
    shop.productInput.parse({ slug: 'a', name: 'Gamis A', category: 'Gamis', price: 100000, weightGrams: 600, variants: [{ color: 'Hitam', size: 'M', stock: 5 }] }),
    null,
  )
  variant = (await query('select id from variants where product_id = $1', [id]))[0].id
})

test('stock labels', () => {
  assert.deepEqual([0, 1, 5, 6].map(shop.stockLabel), ['Habis', 'Sisa 1', 'Sisa 5', 'Tersedia'])
})

test('quote rounds weight up and caps the voucher', async () => {
  const q = await shop.quote(shop.quoteInput.parse({ items: [{ variantId: variant, qty: 2 }], province: 'Sumatera Selatan', voucher: 'test10' }))
  assert.deepEqual([q.subtotal, q.discount, q.shipping, q.total], [200000, 15000, 44000, 229000])
})

test('more than 10 of one variant is refused', () => {
  assert.equal(shop.quoteInput.safeParse({ items: [{ variantId: variant, qty: 11 }] }).success, false)
})

test('checkout holds stock, repeats safely, and expiry gives stock and voucher back', async () => {
  const key = randomUUID()
  const o = await order({ checkoutKey: key, voucher: 'TEST10', expectedTotal: 229000 })
  assert.deepEqual(await order({ checkoutKey: key, voucher: 'TEST10', expectedTotal: 229000 }), o)
  assert.deepEqual([await stock(), await used()], [3, 1])
  await assert.rejects(order({ voucher: 'TEST10', expectedTotal: 229000 }), code(400))
  await query("update orders set expires_at = now() - interval '1 minute' where token = $1", [o.token])
  await Promise.all([shop.expireOrders(), shop.expireOrders()])
  assert.deepEqual([await stock(), await used()], [5, 0])
  await assert.rejects(shop.simulatePayment(o.token, 'success'), code(409))
})

test('a changed total and an oversold cart leave stock alone', async () => {
  await assert.rejects(order({ expectedTotal: 1 }), code(409))
  await assert.rejects(order({ items: [{ variantId: variant, qty: 6 }] }), code(409))
  assert.equal(await stock(), 5)
})

test('parallel buyers cannot oversell', async () => {
  const r = await Promise.allSettled([1, 2, 3].map(() => order()))
  assert.equal(r.filter((x) => x.status === 'fulfilled').length, 2)
  assert.equal(await stock(), 1)
  for (const x of r) if (x.status === 'fulfilled') await shop.simulatePayment(x.value.token, 'expired')
  assert.equal(await stock(), 5)
})

test('order runs from payment to return', async () => {
  const o = await order()
  const id = (await query('select id from orders where token = $1', [o.token]))[0].id
  await assert.rejects(shop.updateOrder(id, { action: 'ship', courier: 'JNE', resi: 'X1' }), code(409))
  await assert.rejects(shop.requestReturn(o.token, { kind: 'exchange', reason: 'kekecilan' }), code(409))
  await shop.simulatePayment(o.token, 'failed')
  await shop.simulatePayment(o.token, 'success')
  await shop.updateOrder(id, { action: 'ship', courier: 'JNE', resi: 'X1' })
  await assert.rejects(shop.updateOrder(id, { action: 'cancel' }), code(409))
  await shop.receiveOrder(o.token)
  await shop.requestReturn(o.token, { kind: 'exchange', reason: 'kekecilan' })
  await assert.rejects(shop.requestReturn(o.token, { kind: 'refund', reason: 'lagi' }), code(409))
  const full = await shop.getOrder(o.token)
  assert.deepEqual([full.status, full.resi, full.return.kind, full.items[0].qty], ['completed', 'X1', 'exchange', 2])
  assert.equal(full.email, 'tes@example.com')
  const mails = await query('select subject from outbox where subject like $1 order by id', [`[${o.code}]%`])
  assert.equal(mails.length, 4)
})

test('orders belong to the account that placed them', async () => {
  const o = await order()
  const other = await auth.register({ email: 'lain@example.com', password: 'rahasia-123', name: 'Lain' })
  assert.equal((await shop.listOrders(buyer.id))[0].code, o.code)
  assert.match((await shop.listOrders(buyer.id))[0].items, /^Gamis A Hitam M x2$/)
  assert.deepEqual(await shop.listOrders(other.id), [])
  assert.equal(await shop.checkOwner(o.token, buyer), true)
  await assert.rejects(shop.checkOwner(o.token, other), code(404))
  await assert.rejects(shop.checkOwner(o.token, other, true), code(404))
  const admin = { id: other.id, role: 'admin' as const }
  await assert.rejects(shop.checkOwner(o.token, admin), code(404))
  assert.equal(await shop.checkOwner(o.token, admin, true), false)
  await assert.rejects(shop.checkOwner(randomUUID(), admin, true), code(404))
})

test('payment simulation is off unless enabled', async () => {
  process.env.PAYMENT_MODE = ''
  await assert.rejects(shop.simulatePayment(randomUUID(), 'success'), code(403))
  process.env.PAYMENT_MODE = 'simulasi'
})

test('login checks the password and locks after repeated failures', async () => {
  await auth.register({ email: 'a@example.com', password: 'rahasia-123', name: 'A' })
  const u = await auth.login({ email: 'a@example.com', password: 'rahasia-123' }, 'ip')
  assert.equal(u.role, 'customer')
  const { token } = await auth.createSession(u.id)
  assert.equal((await auth.sessionUser(token))?.id, u.id)
  await auth.endSession(token)
  assert.equal(await auth.sessionUser(token), null)
  for (let i = 0; i < 8; i++) await assert.rejects(auth.login({ email: 'a@example.com', password: 'salah-banget' }, 'ip'), code(401))
  await assert.rejects(auth.login({ email: 'a@example.com', password: 'rahasia-123' }, 'ip'), code(429))
})
