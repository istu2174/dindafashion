import { query } from '@/lib/db.ts'
import { route } from '@/lib/http.ts'

export const GET = route(async () => {
  const [[settings], shipping, categories, variants] = await Promise.all([
    query('select store_name, wa_number, pay_minutes from settings'),
    query('select province, per_kg, eta from shipping_rates order by province'),
    query('select distinct category from products where active order by category'),
    query('select distinct v.color, v.size from variants v join products p on p.id = v.product_id where v.active and p.active'),
  ])
  return {
    ...settings,
    shipping,
    categories: categories.map((c) => c.category),
    colors: [...new Set(variants.map((v) => v.color))].sort(),
    sizes: [...new Set(variants.map((v) => v.size))],
  }
})
