import json, re
from collections import Counter, defaultdict
import os
HERE=os.path.dirname(os.path.abspath(__file__))
D=os.environ.get('IMPORT_WORK', os.path.join(HERE,'work'))+'/'
os.makedirs(D, exist_ok=True)
recs=json.load(open(D+'recs.json'))
DROP={'м','э','кг','м а','(гост)','(ту)','( сто)','(гост -21)','(гост-21)','( в)'}
def clean_extra(e):
    e=re.sub(r'\s+',' ',e).strip()
    return e
def kgfmt(kg):
    v=kg.replace(',','.')
    try:
        f=float(v); s=('%g'%f).replace('.',',')
        return s
    except: return kg
def squash(x): return re.sub(r'\s+','',x).lower()
MANUAL={'марка БЦ О':'марка БЦОМ','техн, марк':'техн'}
for r in recs:
    k=r['kval']
    if k in MANUAL: full=MANUAL[k]
    elif len(k)==10:
        toks=[t.strip() for t in re.split(r';|,(?!\d)',r['char']) if t.strip()]
        if squash(toks[0]).startswith(squash(k)): full=toks[0]
        elif len(toks)>1 and squash(toks[0]+','+toks[1]).startswith(squash(k)): full=toks[0]+', '+toks[1]
        else: full=k
    else: full=k
    if full!=k:
        parts={squash(p) for p in re.split(r';|,(?!\d)',full)}|{squash(full)}
        r['extras']=[e for e in r['extras'] if squash(e) not in parts]
        r['kval']=full
FIX={
 'КИТАЙ CAS 1314-56-3':(['CAS 1314-56-3'],'КИТАЙ'),
 'КИТАЙ ВР/USP/FCC/ЕР/ Е300':(['BP/USP/FCC/EP/E300'],'КИТАЙ'),
 'РОССИЯ ТУ 6-09-13-945-94':(['ТУ 6-09-13-945-94'],'РОССИЯ'),
 'N-Hexane КИТАЙ':(['N-Hexane'],'КИТАЙ'),
 'КАЗАХСТАН.':([],'КАЗАХСТАН'),
 'Азербайджан':([],'АЗЕРБАЙДЖАН'),
 'природный РОССИЯ':(['природный'],'РОССИЯ'),
 'мешок':([],None),'пакет п/э':([],None),'банка стекл.1л':([],None),'канистра 31,5 л. п/э':([],None),
 'с клапаном':([],None),'барабан 50':([],None),'пакет п/эт 5':([],None),'изм.1-3':([],None),
}
for r in recs:
    new=[]
    for e in r['extras']:
        k=re.sub(r'\s+',' ',e).strip()
        if k in FIX:
            ex,c=FIX[k]; new+=ex
            if c: r['country']=c
        else: new.append(e)
    r['extras']=new
for r in recs:
    r['extras']=[clean_extra(e) for e in r['extras'] if e.strip().lower() not in DROP and len(e.strip())>1]
    base=r['name'] + (f" {r['kval']}" if r['kval'] else '')
    r['base']=base
    r['tail']=f"{r['pack']}, {kgfmt(r['kg'])} кг" if r['pack'] else f"{kgfmt(r['kg'])} кг"
# exact duplicates: identical name,kval,pack,kg,std,country,extras
seen={}; dups=[]; uniq=[]
for r in recs:
    k=(r['name'],r['kval'],r['pack'],r['kg'],r['std'],r['country'],tuple(r['extras']))
    if k in seen: dups.append((seen[k]['no'],r['no'])); continue
    seen[k]=r; uniq.append(r)
# name construction with disambiguation levels
def mk(r,level):
    parts=[r['base']]
    if level>=2 and r['extras']: parts[0]+=' '+' '.join(r['extras'])
    s=parts[0]+', '+r['tail']
    if level>=1 and r['country']: s+=f" ({r['country'].capitalize() if ' ' not in r['country'] else r['country'].title()})"
    if level>=3: s+=f" — {r['std']}"
    return s
level={id(r):0 for r in uniq}
for lv in range(1,4):
    names=Counter(mk(r,level[id(r)]) for r in uniq)
    for r in uniq:
        if names[mk(r,level[id(r)])]>1: level[id(r)]=lv
names=Counter(mk(r,level[id(r)]) for r in uniq)
for r in uniq: r['name_ru_full']=mk(r,level[id(r)]); r['level']=level[id(r)]
print('input',len(recs),'exact dups skipped',len(dups),'products',len(uniq))
print('still colliding',sum(v-1 for v in names.values() if v>1))
print('levels',Counter(r['level'] for r in uniq))
for r in uniq[:12]: print(' ',r['name_ru_full'])
print('examples level>=2:'); [print(' ',r['name_ru_full']) for r in [r for r in uniq if r['level']>=2][:8]]
json.dump(uniq,open(D+'products.json','w'),ensure_ascii=False,indent=0)
json.dump(dups,open(D+'dups.json','w'))
