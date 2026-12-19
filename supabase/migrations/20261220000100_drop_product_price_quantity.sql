-- Narxlar o'zgaruvchan bo'lgani uchun saytda ko'rsatilmaydi; ombordagi
-- son o'rniga products.availability ishlatiladi. Eski ustunlar o'chiriladi.
-- CASCADE yo'q: biror view/funksiya ularga bog'liq bo'lsa, xato beradi.
alter table public.products drop column if exists price;
alter table public.products drop column if exists quantity;
