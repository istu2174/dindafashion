import { hashPassword } from '../lib/auth.ts'
import { migrate, query } from '../lib/db.ts'
import { saveProduct } from '../lib/shop.ts'

await migrate()

// Example rates for the demo, not real courier prices.
const rates: [number, string, string[]][] = [
  [12000, '1-3 hari', ['DKI Jakarta', 'Banten', 'Jawa Barat']],
  [16000, '2-4 hari', ['Jawa Tengah', 'DI Yogyakarta', 'Jawa Timur', 'Lampung']],
  [22000, '2-5 hari', ['Sumatera Selatan', 'Bengkulu', 'Jambi', 'Bangka Belitung', 'Bali']],
  [30000, '3-6 hari', ['Riau', 'Kepulauan Riau', 'Sumatera Barat', 'Sumatera Utara', 'Aceh', 'Nusa Tenggara Barat']],
  [38000, '3-7 hari', ['Kalimantan Barat', 'Kalimantan Tengah', 'Kalimantan Selatan', 'Kalimantan Timur', 'Kalimantan Utara', 'Sulawesi Selatan']],
  [48000, '4-8 hari', ['Sulawesi Barat', 'Sulawesi Tengah', 'Sulawesi Tenggara', 'Gorontalo', 'Sulawesi Utara', 'Nusa Tenggara Timur']],
  [85000, '5-12 hari', ['Maluku', 'Maluku Utara', 'Papua', 'Papua Barat', 'Papua Barat Daya', 'Papua Selatan', 'Papua Tengah', 'Papua Pegunungan']],
]
for (const [perKg, eta, provinces] of rates)
  for (const p of provinces)
    await query('insert into shipping_rates (province, per_kg, eta) values ($1,$2,$3) on conflict do nothing', [p, perKg, eta])

const [{ n }] = await query('select count(*)::int as n from products')
if (n === 0) {
  const sizeChart = [
    { size: 'S', bust: 92, length: 135 },
    { size: 'M', bust: 98, length: 138 },
    { size: 'L', bust: 104, length: 140 },
    { size: 'XL', bust: 112, length: 142 },
  ]
  const demo: [string, string, string, number, number | null, number, string[]][] = [
    ['gamis-aisyah', 'Gamis Aisyah', 'Gamis', 289000, 349000, 600, ['Hitam', 'Sage', 'Maroon']],
    ['gamis-zahra', 'Gamis Zahra', 'Gamis', 325000, null, 650, ['Dusty Pink', 'Navy']],
    ['abaya-noor', 'Abaya Noor', 'Abaya', 399000, 459000, 700, ['Hitam', 'Mocca']],
    ['tunik-hana', 'Tunik Hana', 'Tunik', 179000, null, 350, ['Sage', 'Putih']],
    ['kulot-rania', 'Kulot Rania', 'Bawahan', 149000, null, 400, ['Hitam', 'Mocca']],
    ['outer-salma', 'Outer Salma', 'Outer', 219000, 259000, 450, ['Navy', 'Maroon']],
  ]
  for (const [slug, name, category, price, comparePrice, weightGrams, colors] of demo)
    await saveProduct(
      {
        slug, name, category, price, comparePrice, weightGrams, sizeChart, active: true,
        description: `${name}, produk contoh untuk demo.`,
        variants: colors.flatMap((color, c) => sizeChart.map(({ size }, s) => ({ color, size, stock: [12, 3, 8, 0][(c + s) % 4] }))),
      },
      null,
    )
  await query("insert into vouchers (code, kind, value, max_discount, min_subtotal, quota) values ('DINDA10', 'percent', 10, 50000, 200000, 100) on conflict do nothing")
}

// The shop was called Selaya before. A name or voucher that was already changed or used stays.
await query("update settings set store_name = 'DINDA FASHION' where store_name = 'Selaya'")
await query("update vouchers set code = 'DINDA10' where code = 'SELAYA10' and not exists (select 1 from orders where voucher_code = 'SELAYA10') and not exists (select 1 from vouchers where code = 'DINDA10')")

const { ADMIN_EMAIL: email, ADMIN_PASSWORD: password } = process.env
if (email && password) {
  if (password.length < 8) throw new Error('ADMIN_PASSWORD minimal 8 karakter')
  await query(
    `insert into users (email, password_hash, name, role) values ($1, $2, 'Admin', 'admin')
     on conflict (email) do update set password_hash = excluded.password_hash, role = 'admin'`,
    [email.toLowerCase(), await hashPassword(password)],
  )
  console.log('Akun admin siap:', email)
} else console.log('ADMIN_EMAIL/ADMIN_PASSWORD kosong, akun admin dilewati')
console.log('Database siap')
process.exit(0)
