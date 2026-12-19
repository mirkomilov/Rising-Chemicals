# final.json -> work/sql/chunk_NN.sql (har birida 300 tadan mahsulot).
# Ishlatish: python3 -I sql.py <kategoriya_uuid> <rasm_url>
# Har bir qator faqat bazada shu name_ru bo'lmasa qo'shiladi (takror yozuvsiz).
# created_at Excel tartibini saqlash uchun 1 ms dan oshib boradi.
import json, os, sys, datetime
HERE=os.path.dirname(os.path.abspath(__file__))
D=os.environ.get('IMPORT_WORK', os.path.join(HERE,'work'))+'/'
cat, url = sys.argv[1], sys.argv[2]
assert "'" not in cat+url
F=json.load(open(D+'final.json'))
base=datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
rows=[dict(ord=i, **{k:r[k] for k in ('name_ru','name_uz','name_en','tech_params_ru','tech_params_uz','tech_params_en')}) for i,r in enumerate(F)]
os.makedirs(D+'sql', exist_ok=True)
for n in range(0, len(rows), 300):
    chunk=json.dumps(rows[n:n+300], ensure_ascii=False)
    assert '$json$' not in chunk
    open(D+f'sql/chunk_{n//300:02d}.sql','w').write(f"""insert into public.products (name_ru,name_uz,name_en,tech_params_ru,tech_params_uz,tech_params_en,category_id,availability,image_urls,is_top,is_active,created_at)
select x.name_ru,x.name_uz,x.name_en,x.tech_params_ru,x.tech_params_uz,x.tech_params_en,'{cat}'::uuid,'in_stock',array['{url}'],false,true,'{base}'::timestamptz + x.ord * interval '1 millisecond'
from jsonb_to_recordset($json${chunk}$json$::jsonb) as x(ord int,name_ru text,name_uz text,name_en text,tech_params_ru jsonb,tech_params_uz jsonb,tech_params_en jsonb)
where not exists (select 1 from public.products p where p.name_ru = x.name_ru);
""")
print(len(rows), 'mahsulot ->', D+'sql/')
