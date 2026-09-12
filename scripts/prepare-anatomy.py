"""Subset CC-BY-4.0 BodyParts3D geometry; no reference application code reused."""
import json, urllib.request, concurrent.futures, pathlib, gzip
base='https://human-atlas-seven.vercel.app'
x=json.load(urllib.request.urlopen(base+'/models/atlas.json'))
parts=x['parts']
chunks=set(p['chunk'] for p in parts)
def get(i):return i,urllib.request.urlopen(base+x['chunks'][i]['url']).read()
data=dict(concurrent.futures.ThreadPoolExecutor(max_workers=5).map(get,chunks))
dest=pathlib.Path('web/public/anatomy');dest.mkdir(parents=True,exist_ok=True)
manifest=[];files=[]
for system in sorted(set(p['system'] for p in parts)):
 out=bytearray()
 for p in [p for p in parts if p['system']==system]:
  q={k:p[k] for k in ['id','name','system','vertexCount','indexCount','bounds']}
  for field,size in [('positions',p['vertexCount']*12),('normals',p['vertexCount']*6),('indices',p['indexCount']*4)]:
   while len(out)%4:out.append(0)
   q[field]=len(out);out.extend(data[p['chunk']][p[field]:p[field]+size])
  manifest.append(q)
 filename=system+'.bin';(dest/filename).write_bytes(gzip.compress(out,compresslevel=9));files.append({'system':system,'url':'/anatomy/'+filename,'bytes':len(out)})
(dest/'atlas.json').write_text(json.dumps({'parts':manifest,'files':files,'credit':'BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International'},separators=(',',':')))
old=dest/'body.bin.gz'
if old.exists():old.unlink()
print(len(parts),'parts',sum(f['bytes'] for f in files),'raw bytes')
