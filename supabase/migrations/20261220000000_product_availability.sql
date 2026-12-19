-- Mahsulot narxi va ombordagi soni endi ishlatilmaydi. Ularning o'rniga
-- har bir mahsulotda mavjudlik holati bor:
--   in_stock — mavjud (В наличии)
--   on_order — buyurtma asosida olib kelinadi (Под заказ)
-- products.price va products.quantity ustunlari hozircha eski ma'lumot
-- sifatida saqlanib qoldi (default 0), ilova ularni o'qimaydi/yozmaydi.

alter table public.products
  add column if not exists availability text not null default 'in_stock';

alter table public.products
  drop constraint if exists products_availability_check;
alter table public.products
  add constraint products_availability_check
  check (availability in ('in_stock', 'on_order'));

-- Yangi zayavkalarda narx bo'lmaydi; eski zayavkalarning narxi saqlanadi.
alter table public.order_items
  alter column price_at_order drop not null;
