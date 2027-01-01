# 선로 둘레의 실제 건물·도로·물·땅 쓰임을 OSM에서 뽑는다.  ex.py <sk.pbf> <out.pkl> a|w   (a 면, w 길)
import re, osmium, pickle, json, sys, time, numpy as np
from pyproj import Transformer
from scipy import ndimage
t0 = time.time(); F = Transformer.from_crs(4326, 5179, always_xy=True); R = json.load(open('/home/user/subwaysimulatorgame/routes.json'))
C = 50; X0, Y0, NX, NY = -320000, -500000, 13000, 14500  # 50m 격자
M = np.zeros((NX, NY), bool); tot = 0
for r in R:
    g = np.cumsum(np.array(r['g']).reshape(-1, 2), axis=0).astype(float); L = np.r_[0, np.cumsum(np.hypot(*np.diff(g, axis=0).T))]; L *= r['len'] / L[-1]; d = np.arange(0, r['len'], 20.); f = np.zeros(len(d), int)
    for a, c in zip(r['f'][::2], r['f'][1::2]): f[d >= a] = c
    o = ndimage.binary_dilation(f != 1, iterations=8); x, y = np.interp(d, L, g[:, 0]), np.interp(d, L, g[:, 1]); M[((x[o] - X0) / C).astype(int), ((y[o] - Y0) / C).astype(int)] = 1
k = 5; yy, xx = np.mgrid[-k:k + 1, -k:k + 1]; near = ndimage.binary_dilation(M, xx * xx + yy * yy <= 4.2 ** 2); k = 9; yy, xx = np.mgrid[-k:k + 1, -k:k + 1]; far = ndimage.binary_dilation(M, xx * xx + yy * yy <= 81)
print('격자', near.sum(), far.sum(), round(time.time() - t0), flush=True)
def hit(N, x, y): i = ((x - X0) / C).astype(int); j = ((y - Y0) / C).astype(int); ok = (i >= 0) & (i < NX) & (j >= 0) & (j < NY); return ok.any() and N[i[ok], j[ok]].any()
# 좌표 근사: 먼저 거친 경위도 격자로 거른다
lo0, la0, s = 125, 33.5, 400; Q = np.zeros((2000, 2200), bool); I = Transformer.from_crs(5179, 4326, always_xy=True); a, b = np.nonzero(far); lo, la = I.transform(a * C + X0 + 1e6 + 25, b * C + Y0 + 1.9e6 + 25); qi, qj = ((lo - lo0) * s).astype(int), ((la - la0) * s).astype(int)
for u in (-1, 0, 1):
    for v in (-1, 0, 1): Q[qi + u, qj + v] = 1
def pre(lon, lat): i, j = int((lon - lo0) * s), int((lat - la0) * s); return 0 <= i < 2000 and 0 <= j < 2200 and Q[i, j]
def num(v):
    m = re.search(r'\d+(\.\d+)?', v or ''); return float(m[0]) if m and '지하' not in v else 0
WIDE = len(sys.argv) > 4
if WIDE: k = 24 * 5; far = ndimage.distance_transform_edt(~M) <= k; Q[:] = 0; a, b = np.nonzero(far); lo, la = I.transform(a * C + X0 + 1e6 + 25, b * C + Y0 + 1.9e6 + 25); qi, qj = ((lo - lo0) * s).astype(int), ((la - la0) * s).astype(int); Q[qi, qj] = 1
O = []; n = 0
if sys.argv[3] == 'a':
    fp = osmium.FileProcessor(sys.argv[1]).with_areas(osmium.filter.KeyFilter(*([] if len(sys.argv) > 4 else ['building']), 'landuse', 'natural', 'water', 'leisure', 'waterway')).with_filter(osmium.filter.KeyFilter(*([] if len(sys.argv) > 4 else ['building']), 'landuse', 'natural', 'water', 'leisure', 'waterway'))
    for o in fp:
        if not o.is_area(): continue
        n += 1; t = o.tags; B = t.get('building')
        if B == 'no': B = None
        k = 'b' if B else None
        if not k:
            l, na, le = t.get('landuse'), t.get('natural'), t.get('leisure')
            if na == 'water' or l in ('reservoir', 'basin') or t.get('waterway') in ('riverbank', 'dock'): k = 'w'
            elif l == 'forest' or na in ('wood', 'scrub'): k = 'f'
            elif l in ('farmland', 'orchard', 'farmyard', 'greenhouse_horticulture', 'paddy', 'plant_nursery'): k = 'a'
            elif WIDE and l in ('residential', 'commercial', 'retail'): k = 'i'
            elif le in ('park', 'garden', 'pitch', 'golf_course', 'playground') or l in ('grass', 'meadow', 'cemetery', 'recreation_ground') or na in ('grassland', 'heath', 'wetland'): k = 'g'
            elif l in ('industrial', 'railway'): k = 'i'
            elif na in ('sand', 'beach'): k = 's'
        if not k or WIDE and k not in 'wfi': continue
        for q in o.outer_rings():
            try: p = np.array([(z.lon, z.lat) for z in q])
            except Exception: continue
            if k == 'b' and not pre(*p[0]): continue
            if k != 'b' and not any(pre(*z) for z in p[::max(1, len(p) // 400)]):
                i = ((p - [lo0, la0]) * s).astype(int); a, b = i.min(0), i.max(0) + 1
                if (b - a).max() < 3 or not Q[max(0, a[0]):b[0], max(0, a[1]):b[1]].any(): continue
            x, y = F.transform(p[:, 0], p[:, 1]); x -= 1e6; y -= 1.9e6
            if k == 'b' and not hit(far if num(t.get('building:levels')) > 12 or B == 'apartments' else near, x, y): continue
            O.append((k, np.c_[x, y], {z: t.get(z) for z in ('building', 'building:levels', 'height', 'name') if z in t} if k == 'b' else {}))
else:
    for o in osmium.FileProcessor(sys.argv[1], osmium.osm.NODE | osmium.osm.WAY).with_locations('flex_mem').with_filter(osmium.filter.KeyFilter('highway', 'waterway', 'barrier')):
        if not o.is_way(): continue
        t = o.tags; h = t.get('highway'); w = t.get('waterway'); k = 'r' if h else 'v' if w in ('river', 'stream', 'canal') else 'n' if t.get('barrier') == 'noise_barrier' else None
        if not k or t.get('area') == 'yes' or h in ('proposed', 'construction', 'platform', 'corridor', 'elevator', 'steps', 'bus_stop', 'footway') or t.get('indoor') == 'yes': continue
        try: p = np.array([(z.lon, z.lat) for z in o.nodes])
        except Exception: continue
        if len(p) < 2 or not any(pre(*z) for z in p): continue
        x, y = F.transform(p[:, 0], p[:, 1]); O.append((k, np.c_[x - 1e6, y - 1.9e6], {z: t.get(z) for z in ('highway', 'waterway', 'bridge', 'tunnel', 'lanes', 'layer', 'name', 'oneway', 'covered', 'width') if z in t}))
import collections; print(n, collections.Counter(o[0] for o in O), round(time.time() - t0), flush=True); pickle.dump(O, open(sys.argv[2], 'wb'), 4)
