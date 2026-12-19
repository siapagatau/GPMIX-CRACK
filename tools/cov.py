import json,glob,os,sys
d0=sys.argv[1]
files={}
for f in glob.glob('/tmp/cov/*.json'):
    d=json.load(open(f))
    for r in d['result']:
        name=os.path.basename(r['url'])
        if name.endswith('.js') and os.path.exists(d0+'/'+name): files[name]=r
for name,r in sorted(files.items()):
    src=open(d0+'/'+name).read(); n=len(src); state=[1]*n
    rs=[(rg['startOffset'],rg['endOffset'],rg['count']) for fn in r['functions'] for rg in fn['ranges']]
    rs.sort(key=lambda x:(x[0],-(x[1]-x[0])))
    for s,e,c in rs:
        for i in range(s,min(e,n)): state[i]=1 if c>0 else 0
    print(name.ljust(12),'%5.1f%%'%(100*sum(state)/n))
