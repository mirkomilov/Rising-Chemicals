import json, re, sys
from collections import Counter, defaultdict
import os
HERE=os.path.dirname(os.path.abspath(__file__))
D=os.environ.get('IMPORT_WORK', os.path.join(HERE,'work'))+'/'
os.makedirs(D, exist_ok=True)
rows=json.load(open(D+'raw.json'))['Лист1']
data=[[x.replace('\xa0',' ').strip() for x in r[:7]] for r in rows[10:] if any(x.strip() for x in r[:7])]
COUNTRIES={'РОССИЯ','КИТАЙ','ИНДИЯ','ИТАЛИЯ','ГЕРМАНИЯ','ТУРЦИЯ','КАЗАХСТАН','БЕЛАРУСЬ','ИСПАНИЯ','ЧЕШСКАЯ РЕСПУБЛИКА','ФРАНЦИЯ','БРАЗИЛИЯ','ТУРКМЕНИСТАН','ИНДОНЕЗИЯ','ПОЛЬША','ИРАН','ПЕРУ','УКРАИНА','ЧИЛИ','ВЬЕТНАМ','ЯПОНИЯ','ГРУЗИЯ','КОРЕЯ','АВСТРАЛИЯ','БЕЛЬГИЯ','СОЕДИНЕННЫЕ ШТАТЫ','ИЗРАИЛЬ','АВСТРИЯ','УЗБЕКИСТАН'}
def norm(s): return re.sub(r'\s+',' ',s).strip().lower().rstrip('.,')
def num(s): return s.replace(',','.').replace(' ','')
recs=[]; unknown=Counter()
for r in data:
    no,name,kval,char,pack,kg,std=r
    toks=[t.strip() for t in re.split(r';|,(?!\d)',char.replace('КОРЕЯ, РЕСПУБЛИКА','КОРЕЯ').replace('КОРЕЯ,РЕСПУБЛИКА','КОРЕЯ'))]
    toks=[t for t in toks if t]
    country=None; extras=[]
    for t in toks:
        up=t.upper()
        if up=='РОССИЯ М': country='РОССИЯ'; extras.append('М'); continue
        if up in COUNTRIES: country=up; continue
        if kval and norm(t)==norm(kval): continue
        if pack and (norm(t)==norm(pack) or norm(pack).startswith(norm(t)) or norm(t) in norm(pack)): continue
        if num(t)==num(kg) or (re.fullmatch(r'[\d.,\s]+',t) and abs(float(num(t) or 0)-float(num(kg) or 0))<1e-9): continue
        extras.append(t)
    # kval fragments split by comma (e.g. "Марка А, т")
    kparts={norm(p) for p in re.split(r'[;,]',kval)}
    extras=[e for e in extras if norm(e) not in kparts]
    # pack fragments split by comma (e.g. "банка стекл, 1л")
    pparts={norm(p) for p in re.split(r'[;,]',pack)}
    extras=[e for e in extras if norm(e) not in pparts]
    for e in extras: unknown[e]+=1
    recs.append(dict(no=int(no),name=name,kval=kval,pack=pack,kg=kg,std=std,country=country,extras=extras,char=char))
json.dump(recs,open(D+'recs.json','w'),ensure_ascii=False,indent=0)
print('records',len(recs),'no country',sum(1 for r in recs if not r['country']))
print('extras distinct',len(unknown)); print(unknown.most_common(80))
