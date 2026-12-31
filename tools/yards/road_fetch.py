# 노선 근처 100m 안을 지나는 도로 중 다리, 지하도 표시가 있거나 노선을 가로지르는 것
import json,time,numpy as np,shapely,pyarrow as pa,pyarrow.parquet as pq,pyarrow.fs as fs,pyarrow.compute as pc
from concurrent.futures import ThreadPoolExecutor
from pyproj import Transformer
TI=Transformer.from_crs(5179,4326,always_xy=True)
R=json.load(open('routes.json'));G=[]
for r in R:
  q=np.array(r['g']).reshape(-1,2).cumsum(0).astype(float);x,y=TI.transform(q[:,0]+1000000,q[:,1]+1900000);G.append(shapely.LineString(np.c_[x,y]).simplify(.00002))
Z=[]
for g in G:
  c=shapely.get_coordinates(g);Z+=[shapely.LineString(c[i:i+9]) for i in range(0,len(c)-1,8)]
T=shapely.STRtree(Z);B=(125.8,34.2,129.65,38.4)
s3=fs.S3FileSystem(anonymous=True,region='us-west-2',connect_timeout=10,request_timeout=30)
files=[f.path for f in s3.get_file_info(fs.FileSelector('overturemaps-us-west-2/release/2026-12-16.0/theme=transportation/type=segment')) if f.size];t=time.time()
def scan(p):
  m=pq.ParquetFile(s3.open_input_file(p)).metadata;idx={m.schema.column(i).path:i for i in range(m.num_columns)};o=[]
  for r in range(m.num_row_groups):
    g=lambda c:m.row_group(r).column(idx['bbox.'+c]).statistics
    if g('xmin').min<=B[2] and g('xmax').max>=B[0] and g('ymin').min<=B[3] and g('ymax').max>=B[1]:o.append((p,r))
  return o
with ThreadPoolExecutor(24) as ex:J=sum(ex.map(scan,files),[])
print(len(J),'groups',round(time.time()-t),flush=True)
def load(a):
  p,r=a
  for k in range(4):
    try:tb=pq.ParquetFile(s3.open_input_file(p),pre_buffer=True).read_row_group(r,columns=['subtype','class','bbox.xmin','bbox.ymin','names.primary','geometry','road_flags','road_surface']);break
    except Exception as e:err=e;time.sleep(3)
  else:raise err
  b=tb['bbox'].combine_chunks();x,y=b.field('xmin'),b.field('ymin')
  tb=tb.filter(pc.and_(pc.and_(pc.and_(pc.greater(x,B[0]),pc.less(x,B[2])),pc.and_(pc.greater(y,B[1]),pc.less(y,B[3]))),pc.equal(tb['subtype'],'road')))
  if not len(tb):return []
  g=shapely.from_wkb(tb['geometry'].to_numpy(zero_copy_only=False));i=np.unique(T.query(g,'intersects')[0]);o=[]
  for q,h in zip(tb.take(pa.array(i)).select(['class','names','road_flags']).to_pylist(),g[i]):
    o.append({'f':[(v['values'],v['between']) for v in(q['road_flags'] or [])],'c':q['class'],'n':(q['names'] or {}).get('primary'),'g':shapely.get_coordinates(h).round(6).tolist()})
  return o
n=0
with ThreadPoolExecutor(6) as ex,open('ov_road.jsonl','w') as w:
  for i,rows in enumerate(ex.map(load,J)):
    for q in rows:w.write(json.dumps(q,ensure_ascii=False)+'\n');n+=1
    if i%10==0:print(i,n,round(time.time()-t),flush=True)
print('끝',n,round(time.time()-t))
