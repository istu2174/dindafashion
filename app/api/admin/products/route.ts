import { query } from '@/lib/db.ts'
import { adminRoute, body } from '@/lib/http.ts'
import { productInput, saveProduct } from '@/lib/shop.ts'

export const GET = adminRoute(() =>
  query(`select p.*,
    (select coalesce(json_agg(json_build_object('id', v.id, 'color', v.color, 'size', v.size, 'stock', v.stock, 'active', v.active) order by v.id), '[]')
     from variants v where v.product_id = p.id) as variants,
    (select coalesce(json_agg(i.id order by i.id), '[]') from product_images i where i.product_id = p.id) as image_ids
    from products p order by p.id desc`),
)

export const POST = adminRoute(async (req) => saveProduct(await body(req, productInput), null))
