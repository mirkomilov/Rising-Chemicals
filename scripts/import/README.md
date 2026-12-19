# Excel'dan mahsulot importi

Ta'minotchi prays-listini (`.xlsx`) `products` jadvaliga uch tilda (ru/uz/en) yozadi.
Faqat Python standart kutubxonasi kerak.

Birinchi marta `reaktivlar.xlsx` → "Химические реактивы" uchun ishlatilgan
(1580 qator → 1506 mahsulot, 74 takror tashlab yuborilgan).

## Bosqichlar

```sh
python3 -I scripts/import/read_xlsx.py fayl.xlsx scripts/import/work/raw.json
python3 -I scripts/import/parse.py   # qatorlarni ajratadi: kval, fasovka, kg, mamlakat, qo'shimcha
python3 -I scripts/import/build.py   # kesilgan kvalni tiklaydi, takrorlarni tashlaydi, nom yasaydi
python3 -I scripts/import/gen.py     # uz/en tarjima + texnik parametrlar -> work/final.json
python3 -I scripts/import/sql.py <kategoriya_uuid> <rasm_url>   # -> work/sql/chunk_NN.sql
for f in scripts/import/work/sql/chunk_*.sql; do supabase db query --linked -f "$f"; done
```

Ishchi fayllar `scripts/import/work/` ga yoziladi (git'ga kirmaydi; boshqa joy uchun `IMPORT_WORK`).

## Yangi fayl uchun nimani moslash kerak

- `parse.py`: varaq nomi (`Лист1`) va sarlavha qatori (`rows[10:]` — ma'lumot 11-qatordan boshlanadi).
- `tr_names_*.tsv`: yangi moddalar nomlari, `ru<TAB>uz<TAB>en`.
- `dicts.py`: yangi kvalifikatsiya, fasovka, mamlakat va qo'shimcha belgilar tarjimasi.

`gen.py` o'zbekcha/inglizcha matnda kirill harfi qolsa yoki nomlar takrorlansa, buni ko'rsatadi —
bazaga yozishdan oldin ikkalasi ham 0 bo'lishi kerak.
