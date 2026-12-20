-- Import fayllaridagi slug'lar uchun (CSV'da keladi). Ixtiyoriy: eski
-- mahsulotlarda bo'sh qoladi, lekin to'ldirilganlari takrorlanmasligi shart.
alter table public.categories add column if not exists slug text;
alter table public.products add column if not exists slug text;
create unique index if not exists categories_slug_key on public.categories (slug);
create unique index if not exists products_slug_key on public.products (slug);
