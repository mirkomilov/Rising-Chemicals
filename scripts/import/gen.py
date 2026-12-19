import json, re, sys
import os
HERE=os.path.dirname(os.path.abspath(__file__))
D=os.environ.get('IMPORT_WORK', os.path.join(HERE,'work'))+'/'
os.makedirs(D, exist_ok=True)
sys.path.insert(0, HERE)
from dicts import KVAL, PACK, COUNTRY, EXTRA, kval_tr, std_tr, translit
P=json.load(open(D+'products.json'))
NT={}
for f in ['tr_names_1.tsv','tr_names_2.tsv','tr_names_3.tsv']:
    for ln in open(os.path.join(HERE,f)).read().split('\n'):
        if ln: ru,uz,en=ln.split('\t'); NT[ru]=(uz,en)
def kg_str(kg, lang):
    f=float(kg.replace(',','.')); s='%g'%f
    return (s if lang=='en' else s.replace('.',',')) + ' kg' if lang!='ru' else s.replace('.',',')+' кг'
def clean_ru_extra(e): return EXTRA[e][0]
out=[]; missing=set()
for p in P:
    lv=p['level']
    nm_uz,nm_en=NT[p['name']]
    kv=p['kval']; kv_uz,kv_en=kval_tr(kv) if kv else ('','')
    pk_uz,pk_en=PACK[p['pack']] if p['pack'] else ('','')
    c=COUNTRY.get(p['country']) if p['country'] else None
    ex=[EXTRA[e] for e in p['extras']]
    def name(lang):
        base={'ru':p['name'],'uz':nm_uz,'en':nm_en}[lang]
        k={'ru':kv,'uz':kv_uz,'en':kv_en}[lang]
        if k: base+=' '+k if lang!='en' else ', '+k
        if lv>=2 and ex: base+=(' ' if lang!='en' else ', ')+', '.join(x[{'ru':0,'uz':1,'en':2}[lang]] for x in ex)
        pk={'ru':p['pack'],'uz':pk_uz,'en':pk_en}[lang]
        s=base+', '+(pk+', ' if pk else '')+kg_str(p['kg'],lang)
        if lv>=1 and c: s+=f" ({c[{'ru':0,'uz':1,'en':2}[lang]]})"
        if lv>=3 and p['std']: s+=' — '+(p['std'] if lang=='ru' else std_tr(p['std'],lang))
        return re.sub(r'\s+',' ',s).strip()
    def params(lang):
        L={'ru':('Квалификация','Тип фасовки','Фасовка','Стандарт','Страна производства','Дополнительно'),
           'uz':('Kvalifikatsiya','Qadoq turi','Qadoq hajmi',"Standart","Ishlab chiqarilgan mamlakat","Qo'shimcha"),
           'en':('Grade','Packaging type','Pack size','Standard','Country of origin','Additional')}[lang]
        i={'ru':0,'uz':1,'en':2}[lang]
        d={}
        if kv: d[L[0]]={'ru':kv,'uz':kv_uz,'en':kv_en}[lang]
        if p['pack']: d[L[1]]={'ru':p['pack'],'uz':pk_uz,'en':pk_en}[lang]
        d[L[2]]=kg_str(p['kg'],lang)
        if p['std']: d[L[3]]=p['std'] if lang=='ru' else std_tr(p['std'],lang)
        if c: d[L[4]]=c[i]
        if ex: d[L[5]]='; '.join(x[i] for x in ex)
        return d
    rec=dict(src_no=p['no'], name_ru=name('ru'), name_uz=name('uz'), name_en=name('en'),
             tech_params_ru=params('ru'), tech_params_uz=params('uz'), tech_params_en=params('en'))
    out.append(rec)
cyr=re.compile(r'[А-Яа-яЁё]')
bad=[(r['src_no'],k,v) for r in out for k in ('name_uz','name_en') for v in [r[k]] if cyr.search(v)]
bad+=[(r['src_no'],lang,kk+': '+vv) for r in out for lang in ('tech_params_uz','tech_params_en') for kk,vv in r[lang].items() if cyr.search(kk+vv)]
print('products',len(out),'cyrillic leftovers',len(bad))
for b in bad[:30]: print(' ',b)
print('dup names', {k: len(out)-len({r[k] for r in out}) for k in ('name_ru','name_uz','name_en')})
json.dump(out,open(D+'final.json','w'),ensure_ascii=False,indent=1)
for r in out[:2]+[x for x in out if x['src_no'] in (15,1576)]: print(json.dumps(r,ensure_ascii=False,indent=1))
