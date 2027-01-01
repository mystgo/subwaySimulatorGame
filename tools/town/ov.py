# Overture 건물(OSM에 없는 곳을 메운다)에서 선로 둘레만 뽑는다.  ov.py <grid.npy> <out.pkl> [릴리스]
import sys, time, pickle, numpy as np, shapely, pyarrow.parquet as pq, pyarrow.fs as fs, pyarrow.compute as pc, pyarrow as pa
from concurrent.futures import ThreadPoolExecutor
from pyproj import Transformer
B = (125.8, 34.2, 129.65, 38.4); t = time.time(); s3 = fs.S3FileSystem(anonymous=True, region='us-west-2', connect_timeout=10, request_timeout=40); base = f'overturemaps-us-west-2/release/{sys.argv[3] if len(sys.argv) > 3 else "2026-12-16.0"}/theme=buildings/type=building'
files = [f.path for f in s3.get_file_info(fs.FileSelector(base)) if f.size]; N = np.load(sys.argv[1]); F = Transformer.from_crs(4326, 5179, always_xy=True); C, X0, Y0 = 50, -320000, -500000
def scan(p):
    for _ in range(3):
        try: f = pq.ParquetFile(s3.open_input_file(p)); break
        except Exception: f = None
    if f is None: return p, [-1]
    m = f.metadata; ix = {m.schema.column(i).path: i for i in range(m.num_columns)}; o = []
    for r in range(m.num_row_groups):
        g = lambda c: m.row_group(r).column(ix['bbox.' + c]).statistics
        if g('xmin').min <= B[2] and g('xmax').max >= B[0] and g('ymin').min <= B[3] and g('ymax').max >= B[1]: o.append(r)
    return p, o
with ThreadPoolExecutor(32) as ex: R = list(ex.map(scan, files))
jobs = [(p, r) for p, o in R for r in o if r >= 0]; print(len(files), '실패', sum(o == [-1] for _, o in R), '묶음', len(jobs), round(time.time() - t), flush=True)
def near(x, y): i, j = ((x - X0) / C).astype(int), ((y - Y0) / C).astype(int); ok = (i >= 0) & (j >= 0) & (i < N.shape[0]) & (j < N.shape[1]); k = np.zeros(len(x), bool); k[ok] = N[i[ok], j[ok]]; return k
def load(a):
    for _ in range(4):
        try:
            tb = pq.ParquetFile(s3.open_input_file(a[0]), pre_buffer=True).read_row_group(a[1], columns=['bbox', 'height', 'num_floors', 'subtype', 'class', 'sources', 'geometry']); break
        except Exception: tb = None
    if tb is None: return 0, -1, []
    b = tb['bbox'].combine_chunks(); q = [b.field(c).to_numpy(zero_copy_only=False).astype(float) for c in ('xmin', 'xmax', 'ymin', 'ymax')]; x, y = F.transform((q[0] + q[1]) / 2, (q[2] + q[3]) / 2); k = near(x - 1e6, y - 1.9e6); n = len(tb); tb = tb.filter(pa.array(k)); O = []
    for r in tb.to_pylist():
        g = shapely.from_wkb(r['geometry']); g = max(shapely.get_parts(g), key=shapely.area); c = shapely.get_coordinates(g.exterior); u, v = F.transform(c[:, 0], c[:, 1]); O.append((np.c_[u - 1e6, v - 1.9e6], r['height'], r['num_floors'], r['subtype'], r['class'], (r['sources'] or [{}])[0].get('dataset')))
    return n, 0, O
O = []; n = bad = 0
with ThreadPoolExecutor(10) as ex:
    for i, (a, b, c) in enumerate(ex.map(load, jobs)):
        n += a; bad -= b; O += c
        if i % 20 == 0: print(i, n, len(O), bad, round(time.time() - t), flush=True)
import collections; print(n, len(O), '실패', bad, collections.Counter(o[5] for o in O), 'h', sum(o[1] is not None for o in O), 'f', sum(o[2] is not None for o in O), round(time.time() - t)); pickle.dump(O, open(sys.argv[2], 'wb'), 4)
