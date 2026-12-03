create table if not exists settings (
  id int primary key default 1 check (id = 1),
  store_name text not null default 'DINDA FASHION',
  wa_number text not null default '' check (wa_number ~ '^(62[0-9]{8,13})?$'),
  pay_minutes int not null default 60 check (pay_minutes between 5 and 1440)
);
insert into settings (id) values (1) on conflict do nothing;

create table if not exists users (
  id bigint generated always as identity primary key,
  email text not null unique check (email = lower(email)),
  password_hash text not null,
  name text not null,
  role text not null default 'customer' check (role in ('customer', 'admin')),
  created_at timestamptz not null default now()
);

create table if not exists sessions (
  token_hash text primary key,
  user_id bigint not null references users(id) on delete cascade,
  expires_at timestamptz not null
);
create index if not exists sessions_user_id_idx on sessions (user_id);

create table if not exists login_failures (
  key text not null,
  at timestamptz not null default now()
);
create index if not exists login_failures_key_at_idx on login_failures (key, at);

create table if not exists products (
  id bigint generated always as identity primary key,
  slug text not null unique,
  name text not null,
  description text not null default '',
  category text not null,
  price int not null check (price > 0),
  compare_price int check (compare_price > price),
  weight_grams int not null check (weight_grams > 0),
  size_chart jsonb not null default '[]',
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists products_category_idx on products (category) where active;

create table if not exists product_images (
  id bigint generated always as identity primary key,
  product_id bigint not null references products(id) on delete cascade,
  mime text not null,
  bytes bytea not null
);
create index if not exists product_images_product_id_idx on product_images (product_id);

create table if not exists variants (
  id bigint generated always as identity primary key,
  product_id bigint not null references products(id) on delete cascade,
  color text not null,
  size text not null,
  stock int not null default 0 check (stock >= 0),
  active boolean not null default true,
  unique (product_id, color, size)
);

create table if not exists shipping_rates (
  province text primary key,
  per_kg int not null check (per_kg >= 0),
  eta text not null
);

create table if not exists vouchers (
  code text primary key check (code = upper(code)),
  kind text not null check (kind in ('percent', 'fixed')),
  value int not null check (value > 0 and (kind = 'fixed' or value <= 100)),
  max_discount int check (max_discount > 0),
  min_subtotal int not null default 0,
  quota int not null check (quota >= 0),
  used int not null default 0 check (used >= 0),
  expires_at timestamptz,
  active boolean not null default true
);

create table if not exists orders (
  id bigint generated always as identity primary key,
  code text not null unique,
  token uuid not null unique default gen_random_uuid(),
  checkout_key uuid not null unique,
  user_id bigint references users(id) on delete set null,
  name text not null,
  email text not null,
  phone text not null,
  address text not null,
  city text not null,
  postal_code text not null,
  province text not null,
  note text not null default '',
  subtotal int not null,
  discount int not null,
  shipping int not null,
  total int not null check (total >= 0),
  voucher_code text references vouchers(code),
  status text not null default 'pending'
    check (status in ('pending', 'paid', 'shipped', 'completed', 'expired', 'cancelled')),
  courier text,
  resi text,
  expires_at timestamptz not null,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists orders_user_id_idx on orders (user_id);
create index if not exists orders_voucher_code_idx on orders (voucher_code);
create index if not exists orders_pending_idx on orders (expires_at) where status = 'pending';

create table if not exists order_items (
  id bigint generated always as identity primary key,
  order_id bigint not null references orders(id) on delete cascade,
  variant_id bigint not null references variants(id),
  product_name text not null,
  color text not null,
  size text not null,
  price int not null,
  qty int not null check (qty > 0)
);
create index if not exists order_items_order_id_idx on order_items (order_id);
create index if not exists order_items_variant_id_idx on order_items (variant_id);

create table if not exists returns (
  id bigint generated always as identity primary key,
  order_id bigint not null unique references orders(id) on delete cascade,
  kind text not null check (kind in ('exchange', 'refund')),
  reason text not null,
  status text not null default 'requested' check (status in ('requested', 'approved', 'rejected', 'done')),
  admin_note text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists outbox (
  id bigint generated always as identity primary key,
  to_email text not null,
  subject text not null,
  body text not null,
  created_at timestamptz not null default now()
);
