import zipfile, re, sys, json
import xml.etree.ElementTree as ET
NS={'m':'http://schemas.openxmlformats.org/spreadsheetml/2006/main','r':'http://schemas.openxmlformats.org/officeDocument/2006/relationships'}
def col_idx(ref):
    letters=re.match(r'[A-Z]+',ref).group(0); n=0
    for ch in letters: n=n*26+ord(ch)-64
    return n-1
def read(path):
    z=zipfile.ZipFile(path)
    shared=[]
    if 'xl/sharedStrings.xml' in z.namelist():
        for si in ET.fromstring(z.read('xl/sharedStrings.xml')).findall('m:si',NS):
            shared.append(''.join(t.text or '' for t in si.iter('{%s}t'%NS['m'])))
    wb=ET.fromstring(z.read('xl/workbook.xml'))
    rels=ET.fromstring(z.read('xl/_rels/workbook.xml.rels'))
    relmap={r.get('Id'):r.get('Target') for r in rels}
    sheets={}
    for s in wb.find('m:sheets',NS):
        target=relmap[s.get('{%s}id'%NS['r'])].lstrip('/')
        if not target.startswith('xl/'): target='xl/'+target
        rows=[]
        for row in ET.fromstring(z.read(target)).iter('{%s}row'%NS['m']):
            vals={}
            for c in row.findall('m:c',NS):
                t=c.get('t'); v=c.find('m:v',NS); is_=c.find('m:is',NS)
                if t=='s' and v is not None: val=shared[int(v.text)]
                elif t=='inlineStr' and is_ is not None: val=''.join(x.text or '' for x in is_.iter('{%s}t'%NS['m']))
                else: val=v.text if v is not None else ''
                vals[col_idx(c.get('r'))]=val
            if vals:
                rows.append([vals.get(i,'') for i in range(max(vals)+1)])
        sheets[s.get('name')]=rows
    return sheets
if __name__=='__main__':
    sh=read(sys.argv[1])
    json.dump(sh, open(sys.argv[2],'w'), ensure_ascii=False)
    for name,rows in sh.items():
        print('SHEET',name,'rows',len(rows))
        for r in rows[:6]: print('  ',r)
