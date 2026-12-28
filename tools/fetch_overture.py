import sys,time,json,re,subprocess
from concurrent.futures import ThreadPoolExecutor
import pyarrow.parquet as pq, pyarrow.fs as fs, pyarrow.compute as pc, shapely
B=(125.8,34.2,129.65,38.4)
theme,typ=sys.argv[1:3]
s3=fs.S3FileSystem(anonymous=True,region='us-west-2',connect_timeout=10,request_timeout=30)
base=f'overturemaps-us-west-2/release/2026-12-16.0/theme={theme}/type={typ}'
files=[f.path for f in s3.get_file_info(fs.FileSelector(base)) if f.size]
t=time.time()
def scan(p):
    try: f=pq.ParquetFile(s3.open_input_file(p)); m=f.metadata
    except Exception as e: return p,str(e),[]
    idx={m.schema.column(i).path:i for i in range(m.num_columns)}
    out=[]
    for r in range(m.num_row_groups):
        g=lambda c:m.row_group(r).column(idx['bbox.'+c]).statistics
        if g('xmin').min<=B[2] and g('xmax').max>=B[0] and g('ymin').min<=B[3] and g('ymax').max>=B[1]: out.append(r)
    return p,f,out
with ThreadPoolExecutor(24) as ex: R=list(ex.map(scan,files))
print(len(files),'files',sum(len(r[2]) for r in R),'groups',[r[1] for r in R if isinstance(r[1],str)][:2],round(time.time()-t),'s',flush=True)
cols=['id','geometry','subtype','class','names.primary','bbox.xmin','bbox.ymin']+(['level_rules'] if typ=='x' else [])
def load(a):
    p,r=a
    f=pq.ParquetFile(s3.open_input_file(p),pre_buffer=True)
    tb=f.read_row_group(r,columns=['subtype','class','bbox.xmin','bbox.ymin','names.primary','geometry']+(['rail_flags'] if typ=='segment' else []))
    b=tb['bbox'].combine_chunks()
    x,y=b.field('xmin'),b.field('ymin')
    k=pc.and_(pc.and_(pc.greater(x,B[0]),pc.less(x,B[2])),pc.and_(pc.greater(y,B[1]),pc.less(y,B[3])))
    k=pc.and_(k, pc.equal(tb['subtype'],'rail') if typ=='segment' else pc.is_in(tb['class'],__import__('pyarrow').array(['railway_station','railway_halt','subway_station'])))
    return tb.filter(k).to_pylist()
jobs=[(p,r) for p,_,o in R for r in o]
with ThreadPoolExecutor(12) as ex, open(f'ov_{typ}.jsonl','w') as w:
    n=0
    for i,rows in enumerate(ex.map(load,jobs)):
        for q in rows:
            g=shapely.from_wkb(q['geometry']); n+=1
            w.write(json.dumps({'f':[(x['values'],x['between']) for x in (q.get('rail_flags') or [])],'c':q['class'],'n':(q['names'] or {}).get('primary'),'g':shapely.get_coordinates(g).round(6).tolist()},ensure_ascii=False)+'\n')
print(n,'rows',round(time.time()-t),'s')
